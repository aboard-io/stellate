# The parts library

<!-- reference -->

The parts library builds an acoustic instrument from plain words. Name what plays it, what rings and what sends the sound out, and `build` joins them.

```text
use "parts"
```

It brings in [`instrument`](lib-instrument.md), and their functions work too.

Make the instrument with `build`, change it with `fix`, `touch` and `knob`, and give it to the selected operator with `design.instrument instrument=i`. A part takes a map of settings, and `{}` keeps every default. A list inside the list puts parts side by side, such as two strings under one hammer.

Some parts move something solid and some move air. A bow plays a string, a bar, a membrane or a plate. A reed or a slap plays a pipe. When two parts do not fit, the script stops with a sentence that says what to use.

The settings use physical units: metres, kilograms, seconds and newtons. The functions of [instrument](lib-instrument.md) work on the same map.

Table: Functions of parts

| Function | What it does |
| --- | --- |
| [`part_words`](#part-words) | Lists every word of the library with what it does and the settings it takes. |
| [`make_part`](#make-part) | Makes a part from its word. |
| [`pluck`](#pluck) | Plays a string, bar, membrane or plate with a quill or a fingertip. |
| [`hammer`](#hammer) | Plays a string, bar, membrane or plate with the felt hammer of a piano, heavier and softer in the bass. |
| [`strike`](#strike) | Plays a string, bar, membrane or plate with a mallet that is the same on every key. |
| [`bow`](#bow) | Plays a string, bar, membrane or plate with a bow, for as long as the key is held. |
| [`breath`](#breath) | Plays a flue with a jet of air across its edge, as a flute is played. |
| [`reed`](#reed) | Plays a pipe, flue, tube or string with a cane reed. |
| [`lips`](#lips) | Plays a flue with the lips of a brass player. |
| [`slap`](#slap) | Plays the open end of a pipe, flue or tube with a foam paddle. |
| [`wind`](#wind) | Plays a string with wind across it, for as long as the key is held. |
| [`string`](#string) | Rings as a string. |
| [`pipe`](#pipe) | Rings as an open pipe, to be slapped or blown with a reed. |
| [`flue`](#flue) | Rings as the pipe of a flute, open at both ends. |
| [`tube`](#tube) | Rings as the tube of a wind instrument, to be played with a reed. |
| [`bar`](#bar) | Rings as a bar of wood or metal. |
| [`membrane`](#membrane) | Rings as a drumhead over a kettle. |
| [`plate`](#plate) | Rings as a metal plate with free edges. |
| [`board`](#board) | Lets several strings share a soundboard, so that they pass their ring to each other. |
| [`bolt`](#bolt) | Makes a screw to wedge on a string with `fix`. |
| [`rubber`](#rubber) | Makes a piece of rubber to wedge on a string with `fix`. |
| [`rattle`](#rattle) | Makes a loose nut to hang on a string with `fix`. |
| [`body`](#body) | Sends the sound through a wooden box, as a guitar or a violin does. |
| [`bell`](#bell) | Sends the sound out through the bell of a horn, which lets the top out first. |
| [`air`](#air) | Sends the sound of a bar or a plate into the air in front of it. |
| [`room`](#room) | Puts the instrument in a room. |
| [`cannot_play`](#cannot-play) | Says why one part cannot play another. |
| [`players_of`](#players-of) | Names the parts that can play something solid, or air. |
| [`if_air`](#if-air) | Picks one of two values, by whether a part moves air. |
| [`put_part`](#put-part) | Adds a part to an instrument without joining it to anything. |
| [`find_part`](#find-part) | Finds a part of an instrument by its id. |
| [`build`](#build) | Joins parts into an instrument, in the order the sound goes through them. |
| [`level_for`](#level-for) | Works out the level that brings a player and a part that rings to an even loudness. |
| [`fix`](#fix) | Wedges a screw, a piece of rubber or a loose nut on a string. |
| [`tune_by_fundamental`](#tune-by-fundamental) | Marks the instrument to be tuned by its lowest partial. |
| [`tune_by_harmonics`](#tune-by-harmonics) | Marks the instrument to be tuned by its first six harmonics together. |
| [`touch`](#touch) | Sets how hard the softest and the loudest keys play. |
| [`ring_on`](#ring-on) | Lets every part ring on after the key lifts. |
| [`damp_after`](#damp-after) | Damps chosen parts a while after the key lifts. |
| [`knob`](#knob) | Adds a knob to the card of the instrument. |
| [`word_of`](#word-of) | Takes the number off an id and gives the word. |

## part_words

```text
part_words()
```

Lists every word of the library with what it does and the settings it takes.

Returns: (map) One entry for each word. `does` is "plays", "rings", "shares", "holds" or "sends", and `takes` has each setting with its name in the engine and its default.

```spl alone
use "parts"
let w = part_words()
say keys(w)
say w.string.takes
```

```result
["pluck", "hammer", "strike", "bow", "breath", "reed", "lips", "slap", "wind", "string", "pipe", "flue", "tube", "bar", "membrane", "plate", "board", "bolt", "rubber", "rattle", "body", "bell", "air",
{place: ["strike", 0.14], loss: ["loss", 0.998], bright: ["bridge cutoff", 7000], detune: ["detune", 0]}
```

See also: [`make_part`](lib-parts.md#make-part), [`build`](lib-parts.md#build).

## make_part

```text
make_part(word, given)
```

Makes a part from its word. The functions named after the words, such as `string`, call it.

Table: Parameters of make_part

| Parameter | Type | Description |
| --- | --- | --- |
| `word` | string | The word, such as "hammer". |
| `given` | map | The settings to change. The others keep their defaults. |

Returns: (map) The part, for the list of `build`.

Errors: `HAS NO SETTING CALLED` when a setting has another name. The message lists the right ones.

```spl alone
use "parts"
say make_part("bar", {decay: 4})
```

```result
{word: "bar", kind: "bar", does: "rings", moves: "solid", set: {t60: 4, strike: 0.4, mass: 0.02}}
```

See also: [`part_words`](lib-parts.md#part-words), [`build`](lib-parts.md#build).

## pluck

```text
pluck(s)
```

Plays a string, bar, membrane or plate with a quill or a fingertip.

Table: Parameters of pluck

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `stiffness` is in newtons a metre, 900. `hold` is the force at which it slips off, in newtons, 0.6. `speed` is in metres a second, 0.5. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("HARP", [pluck({hold: 0.4}), string({}), body({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`hammer`](lib-parts.md#hammer), [`string`](lib-parts.md#string).

## hammer

```text
hammer(s)
```

Plays a string, bar, membrane or plate with the felt hammer of a piano, heavier and softer in the bass.

Table: Parameters of hammer

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `speed` is how fast it flies, in metres a second, 5. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("PIANO", [hammer({}), [string({detune: -1}), string({detune: 1})], board({}), body({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`strike`](lib-parts.md#strike), [`board`](lib-parts.md#board).

## strike

```text
strike(s)
```

Plays a string, bar, membrane or plate with a mallet that is the same on every key.

Table: Parameters of strike

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `mass` is in kilograms, 0.02. `hard` is the stiffness of the head, 2e7: 1e7 is yarn, 1e9 rubber and 1e11 wood. `speed` is in metres a second, 3. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("MARIMBA", [strike({hard: 1e8}), bar({decay: 1.5}), air({}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`hammer`](lib-parts.md#hammer), [`bar`](lib-parts.md#bar), [`membrane`](lib-parts.md#membrane).

## bow

```text
bow(s)
```

Plays a string, bar, membrane or plate with a bow, for as long as the key is held.

Table: Parameters of bow

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `force` is in newtons, 1.5. `speed` is in metres a second, 0.2. `grain` is the roughness of the hair, 0. `slip` is how gently the grip lets go, 0.1, and less is sharper. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("BOWED BAR", [bow({force: 2}), bar({}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`string`](lib-parts.md#string), [`plate`](lib-parts.md#plate), [`pluck`](lib-parts.md#pluck).

## breath

```text
breath(s)
```

Plays a flue with a jet of air across its edge, as a flute is played.

Table: Parameters of breath

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `travel` is how long the jet takes to the edge, in cycles of the note, 0.5. `offset` is where it meets the edge, 0.1. `gain` is 15, `pressure` 400 pascals, `spread` 1 and `tilt` 0.15. |

Returns: (map) The part, for the list of `build`.

> **Note:** It can join another player on any part that rings, such as `[[reed({}), breath({})], tube({})]`. By itself it needs a flue.

```spl alone
use "parts"
let i = build("FLUTE", [breath({}), flue({}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`flue`](lib-parts.md#flue), [`reed`](lib-parts.md#reed).

## reed

```text
reed(s)
```

Plays a pipe, flue, tube or string with a cane reed.

Table: Parameters of reed

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `opening` is the gap in metres, 0.0004. `stiffness` is the pressure that shuts it, in pascals, 4000. `width` is in metres, 0.012. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("CLARINET", [reed({stiffness: 5000}), tube({}), bell({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`tube`](lib-parts.md#tube), [`lips`](lib-parts.md#lips).

## lips

```text
lips(s)
```

Plays a flue with the lips of a brass player.

Table: Parameters of lips

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `tuning` is the note of the lips against the note of the key, 0.7. `opening` is in metres, 0.0001. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("HORN", [lips({}), flue({radius: 0.01}), bell({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`reed`](lib-parts.md#reed), [`bell`](lib-parts.md#bell).

## slap

```text
slap(s)
```

Plays the open end of a pipe, flue or tube with a foam paddle.

Table: Parameters of slap

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `speed` is in metres a second, 3.5. `touch` is how long it stays, in milliseconds at C3, 4. `mass` is in kilograms, 0.12. `hiss` is the air pushed out from under it, 0.04. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("SLAP TUBE", [slap({speed: 3}), pipe({radius: 0.02}), room({decay: 0.9})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`pipe`](lib-parts.md#pipe), [`strike`](lib-parts.md#strike).

## wind

```text
wind(s)
```

Plays a string with wind across it, for as long as the key is held.

Table: Parameters of wind

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `force` is in newtons, 0.2. `spread` is how many harmonics it stirs, 0.5. `gust` is how it rises and falls, 0.3. `hiss` is 0.2, and `drag`, how it holds the string back, 0.12. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("WIND HARP", [wind({gust: 0.6}), string({loss: 0.9995}), body({}), room({mix: 0.4})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`string`](lib-parts.md#string), [`bow`](lib-parts.md#bow).

## string

```text
string(s)
```

Rings as a string. It is the part that a board or a wedge needs.

Table: Parameters of string

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `place` is where it is played, as a part of its length, 0.14. `loss` is what each round trip keeps, 0.998. `bright` is how much of the top it keeps, in hertz, 7000. `detune` is in cents, 0. |

Returns: (map) The part, for the list of `build`.

> **Note:** Strings are damped when the key lifts. `ring_on` lets them ring.

```spl alone
use "parts"
let i = build("LONG STRING", [pluck({}), string({place: 0.3, loss: 0.9993}), body({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`board`](lib-parts.md#board), [`fix`](lib-parts.md#fix), [`pluck`](lib-parts.md#pluck).

## pipe

```text
pipe(s)
```

Rings as an open pipe, to be slapped or blown with a reed.

Table: Parameters of pipe

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `radius` is in metres at C3, 0.02. `walls` is how rough they are, 1.2: 1 is glass and 8 cardboard. `scale` is how much a shorter pipe narrows, 0.35. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("CARDBOARD", [slap({}), pipe({walls: 8}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`slap`](lib-parts.md#slap), [`flue`](lib-parts.md#flue), [`tube`](lib-parts.md#tube).

## flue

```text
flue(s)
```

Rings as the pipe of a flute, open at both ends. It suits breath and lips.

Table: Parameters of flue

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `radius` is in metres, 0.0075. `loss` is what the end keeps, 0.985. `bright` is how much of the top it keeps, in hertz, 4000. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("DARK FLUTE", [breath({}), flue({bright: 2500}), room({mix: 0.3})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`breath`](lib-parts.md#breath), [`pipe`](lib-parts.md#pipe).

## tube

```text
tube(s)
```

Rings as the tube of a wind instrument, to be played with a reed.

Table: Parameters of tube

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `radius` is in metres, 0.0075. `flare` is the width of the far end against the near one, 1. `loss` is what the end keeps, 0.97. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("SAX", [reed({}), tube({flare: 1.4}), bell({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`reed`](lib-parts.md#reed), [`bell`](lib-parts.md#bell), [`pipe`](lib-parts.md#pipe).

## bar

```text
bar(s)
```

Rings as a bar of wood or metal.

Table: Parameters of bar

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `decay` is in seconds, 2.5. `place` is where it is played, as a part of its length, 0.4. `mass` is in kilograms, 0.02. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("VIBES", [strike({}), bar({decay: 6}), air({}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`strike`](lib-parts.md#strike), [`plate`](lib-parts.md#plate).

## membrane

```text
membrane(s)
```

Rings as a drumhead over a kettle.

Table: Parameters of membrane

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `gives` is how fast it loses its sound, 6. `place` is where it is played, 0.6. `kettle` is the air under it in cubic metres, 0.14. `weight` is in kilograms a square metre, 0.26. `pitched` and `principal` are 1. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("KETTLE", [strike({mass: 0.03, hard: 1e7}), membrane({}), room({mix: 0.3})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`strike`](lib-parts.md#strike), [`tune_by_fundamental`](lib-parts.md#tune-by-fundamental).

## plate

```text
plate(s)
```

Rings as a metal plate with free edges.

Table: Parameters of plate

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `decay` is in seconds, 6. `place` is where along the edge it is played, 0.868. `hold` is how hard the fingers damp it, 20. `shape` is width against length, 0.8. `mass` is 0.02 kg, `slope` 2 and `modes` 72. |

Returns: (map) The part, for the list of `build`.

> **Note:** `slope` makes the top die sooner. More `modes` give a denser sound and cost more of the voice.

```spl alone
use "parts"
let i = build("BOWED PLATE", [bow({}), plate({}), air({}), room({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`bow`](lib-parts.md#bow), [`bar`](lib-parts.md#bar).

## board

```text
board(s)
```

Lets several strings share a soundboard, so that they pass their ring to each other. It goes after the strings.

Table: Parameters of board

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `gives` is how far the board gives way, 0.0004. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("DULCIMER", [strike({hard: 1e9}), [string({detune: -2}), string({detune: 2})], board({}), body({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`string`](lib-parts.md#string), [`hammer`](lib-parts.md#hammer), [`bridge`](lib-instrument.md#bridge).

## bolt

```text
bolt(s)
```

Makes a screw to wedge on a string with `fix`. It bends the harmonics towards a bell.

Table: Parameters of bolt

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `weight` is against the weight of the string, 0.3. `ratio` is its own ring against the note, 1. `loss` is 0.02. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("SCREW PIANO", [hammer({}), string({}), body({})])
fix(i, bolt({weight: 0.2}), "string", 0.35)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`fix`](lib-parts.md#fix), [`rubber`](lib-parts.md#rubber), [`rattle`](lib-parts.md#rattle).

## rubber

```text
rubber(s)
```

Makes a piece of rubber to wedge on a string with `fix`. It mutes the string to a thud.

Table: Parameters of rubber

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `weight` is against the weight of the string, 0.1. `ratio` is 1. `loss` is 1.5, and more is duller. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("MUTED", [hammer({}), string({}), body({})])
fix(i, rubber({}), "string", 0.5)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`fix`](lib-parts.md#fix), [`bolt`](lib-parts.md#bolt).

## rattle

```text
rattle(s)
```

Makes a loose nut to hang on a string with `fix`. It buzzes while the string moves far enough to reach it.

Table: Parameters of rattle

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `weight` is against the weight of the string, 0.08. `play` is the gap in metres, 0.0003. `hard` is how hard it is, 3e6. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("BUZZING", [pluck({}), string({}), body({})])
fix(i, rattle({play: 0.0001}), "string", 0.5)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`fix`](lib-parts.md#fix), [`bolt`](lib-parts.md#bolt).

## body

```text
body(s)
```

Sends the sound through a wooden box, as a guitar or a violin does.

Table: Parameters of body

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `pitch` is the pitch of the box, 1: 2 is a box half the size. `direct` is how much is heard without the box, 0.3. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("SMALL GUITAR", [pluck({}), string({}), body({pitch: 1.6})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`room`](lib-parts.md#room), [`bell`](lib-parts.md#bell).

## bell

```text
bell(s)
```

Sends the sound out through the bell of a horn, which lets the top out first.

Table: Parameters of bell

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `cutoff` is in hertz, 1200. The sound above it gets out. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("OBOE", [reed({width: 0.009}), tube({}), bell({cutoff: 1800})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`tube`](lib-parts.md#tube), [`lips`](lib-parts.md#lips).

## air

```text
air(s)
```

Sends the sound of a bar or a plate into the air in front of it.

Table: Parameters of air

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | Always `{}`, as it takes no settings. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("GLOCK", [strike({hard: 1e11, mass: 0.01}), bar({}), air({})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`bar`](lib-parts.md#bar), [`room`](lib-parts.md#room).

## room

```text
room(s)
```

Puts the instrument in a room. It goes last.

Table: Parameters of room

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The settings to change, or `{}` for the defaults. `mix` is how much of the room is heard, 0 to 1, 0.15. `decay` is in seconds, 1. `size` is 1. `tone` is how bright it is, in hertz, 5000. |

Returns: (map) The part, for the list of `build`.

```spl alone
use "parts"
let i = build("CHAPEL", [bow({}), string({}), body({}), room({mix: 0.4, decay: 3})])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`body`](lib-parts.md#body), [`build`](lib-parts.md#build).

## cannot_play

```text
cannot_play(x, r, alone)
```

Says why one part cannot play another.

Table: Parameters of cannot_play

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | map | The part that plays. |
| `r` | map | The part that rings. |
| `alone` | true or false | `true` when nothing else plays it too. |

Returns: (string) The reason, or "" when they fit.

```spl alone
use "parts"
say cannot_play(bow({}), pipe({}), true)
```

```result
a bow needs something solid, and a pipe is a column of air. Play it with reed or slap, or breath or lips in a flue
```

See also: [`build`](lib-parts.md#build), [`players_of`](lib-parts.md#players-of).

## players_of

```text
players_of(moves)
```

Names the parts that can play something solid, or air.

Table: Parameters of players_of

| Parameter | Type | Description |
| --- | --- | --- |
| `moves` | string | "air" for a column of air. Anything else means solid. |

Returns: (string) A list in words.

```spl alone
use "parts"
say players_of("air")
say players_of("solid")
```

```result
reed or slap, or breath or lips in a flue
strike, hammer, pluck or bow
```

See also: [`cannot_play`](lib-parts.md#cannot-play), [`if_air`](lib-parts.md#if-air).

## if_air

```text
if_air(moves, a, b)
```

Picks one of two values, by whether a part moves air.

Table: Parameters of if_air

| Parameter | Type | Description |
| --- | --- | --- |
| `moves` | string | "air" or "solid". |
| `a` | any value | The value for "air". |
| `b` | any value | The value for anything else. |

Returns: (any value) `a` or `b`.

```spl alone
use "parts"
say if_air(pipe({}).moves, "blow it", "hit it")
```

```result
blow it
```

See also: [`players_of`](lib-parts.md#players-of).

## put_part

```text
put_part(i, p)
```

Adds a part to an instrument without joining it to anything.

Table: Parameters of put_part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `p` | map | The part, such as `string({})`. |

Returns: (string) Its id: the word, with a 2 or a 3 after it when there is one already.

```spl alone
use "parts"
let i = build("SPARE", [pluck({}), string({}), body({})])
say put_part(i, string({}))
```

```result
string2
```

See also: [`find_part`](lib-parts.md#find-part), [`part`](lib-instrument.md#part), [`tie`](lib-instrument.md#tie).

## find_part

```text
find_part(i, id)
```

Finds a part of an instrument by its id.

Table: Parameters of find_part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `id` | string | The id, such as "string2". |

Returns: (map) The part with its `kind` and `set`, or `none` when there is no such part.

```spl alone
use "parts"
let i = build("LOOK", [hammer({}), string({}), body({})])
say find_part(i, "hammer").set
```

```result
{speed: 5}
```

See also: [`put_part`](lib-parts.md#put-part), [`word_of`](lib-parts.md#word-of).

## build

```text
build(name, line)
```

Joins parts into an instrument, in the order the sound goes through them.

Table: Parameters of build

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the instrument. |
| `line` | list | Two or more parts: what plays, what rings, a board if strings share one, and what sends the sound out. A list inside it holds parts side by side. |

Returns: (map) The instrument, ready for `design.instrument`.

Errors: The script stops with a sentence when the parts do not fit. Examples are a list that starts with a part that cannot start a sound, and a bow on a pipe.

> **Note:** It sets the level, so that a reed and a hammer come out about as loud. Strings are damped when the key lifts, and other parts ring on.

> **Note:** A part goes by its word. The second of a kind has a 2 after it, such as "string2".

```spl alone
use "parts"
let i = build("SLAP TUBE", [slap({speed: 3}), pipe({}), room({decay: 0.9})])
knob(i, "SLAP", "How fast the paddle lands", "slap.speed", 1, 6)
keys_for(i, 36, 72)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`knob`](lib-parts.md#knob), [`fix`](lib-parts.md#fix), [`instrument`](lib-instrument.md#instrument), [`design.instrument`](cmd-design.md#design-instrument).

## level_for

```text
level_for(player, r, out)
```

Works out the level that brings a player and a part that rings to an even loudness. `build` uses it.

Table: Parameters of level_for

| Parameter | Type | Description |
| --- | --- | --- |
| `player` | string | The word of the player, such as "bow". |
| `r` | map | The part that rings. |
| `out` | string | What sends the sound out last, such as "body" or "room". |

Returns: (number) The gain. 1 when the pair was not measured.

```spl alone
use "parts"
say level_for("reed", tube({}), "bell")
```

```result
70.795
```

See also: [`build`](lib-parts.md#build).

## fix

```text
fix(i, thing, on, place)
```

Wedges a screw, a piece of rubber or a loose nut on a string.

Table: Parameters of fix

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `thing` | map | The result of `bolt`, `rubber` or `rattle`. |
| `on` | string | The id of the string, such as "string2". |
| `place` | number | Where along the string, from a little past where it is played, to 0.95. With the usual string, 0.17 is the nearest. |

Returns: (string) The id of the new part, for `knob`.

> **Note:** A string holds one thing. Add another string beside it for a second.

```spl alone
use "parts"
let i = build("PREPARED", [hammer({}), [string({}), string({detune: 0.6})], board({}), body({})])
fix(i, bolt({weight: 0.2}), "string2", 0.35)
knob(i, "SCREW", "How heavy the screw is", "bolt.weight", 0.02, 1)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`bolt`](lib-parts.md#bolt), [`rubber`](lib-parts.md#rubber), [`rattle`](lib-parts.md#rattle), [`tune_by_harmonics`](lib-parts.md#tune-by-harmonics).

## tune_by_fundamental

```text
tune_by_fundamental(i)
```

Marks the instrument to be tuned by its lowest partial. Use it for a drum or a plate, whose other partials are not harmonics.

Table: Parameters of tune_by_fundamental

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |

> **Note:** Only the tool that makes tuning tables reads it. It changes nothing in a sound made here.

```spl alone
use "parts"
let i = build("DRUM", [strike({}), membrane({}), room({})])
tune_by_fundamental(i)
say i.hears
```

```result
fundamental
```

See also: [`tune_by_harmonics`](lib-parts.md#tune-by-harmonics), [`keys_for`](lib-instrument.md#keys-for).

## tune_by_harmonics

```text
tune_by_harmonics(i)
```

Marks the instrument to be tuned by its first six harmonics together. Use it when one string is left alone beside prepared ones.

Table: Parameters of tune_by_harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |

> **Note:** Only the tool that makes tuning tables reads it.

```spl alone
use "parts"
let i = build("PREPARED", [hammer({}), [string({}), string({})], board({}), body({})])
tune_by_harmonics(i)
say i.hears
```

```result
harmonics
```

See also: [`tune_by_fundamental`](lib-parts.md#tune-by-fundamental), [`fix`](lib-parts.md#fix).

## touch

```text
touch(i, soft, loud)
```

Sets how hard the softest and the loudest keys play. `build` starts with 0.2 and 1.

Table: Parameters of touch

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `soft` | number | The drive at the lowest velocity, 0 to 1. |
| `loud` | number | The drive at the highest velocity, 0 to 1. |

```spl alone
use "parts"
let i = build("GENTLE", [hammer({}), string({}), body({})])
touch(i, 0.08, 0.7)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`play`](lib-instrument.md#play), [`ring_on`](lib-parts.md#ring-on).

## ring_on

```text
ring_on(i)
```

Lets every part ring on after the key lifts.

Table: Parameters of ring_on

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |

```spl alone
use "parts"
let i = build("OPEN HARP", [pluck({}), string({loss: 0.9995}), body({})])
ring_on(i)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`damp_after`](lib-parts.md#damp-after), [`play`](lib-instrument.md#play).

## damp_after

```text
damp_after(i, ids, seconds)
```

Damps chosen parts a while after the key lifts.

Table: Parameters of damp_after

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `ids` | list of strings | The parts to damp, such as ["string", "string2"]. |
| `seconds` | number | The wait after the key lifts, in seconds. |

```spl alone
use "parts"
let i = build("DAMPED VIBES", [strike({}), bar({decay: 6}), air({}), room({})])
damp_after(i, ["bar"], 0.2)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`ring_on`](lib-parts.md#ring-on), [`play`](lib-instrument.md#play).

## knob

```text
knob(i, name, tip, what, lo, hi)
```

Adds a knob to the card of the instrument. It stands where the part was set.

Table: Parameters of knob

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The instrument that `build` returned. |
| `name` | string | The name on the knob, up to eight letters. |
| `tip` | string | What the knob does, up to 79 letters. |
| `what` | string or list | What it moves: a part, a dot and a setting, such as "slap.speed". A list moves several. |
| `lo` | number | The setting at the bottom of the knob. |
| `hi` | number | The setting at the top. The present value must be between the two. |

Errors: It stops when there is no such part or setting, or when the part is set outside the range.

> **Note:** The knob moves by even ratios when both ends are above 0, and by even steps when one is not. An instrument has at most seven knobs.

```spl alone
use "parts"
let i = build("TWO STRINGS", [hammer({}), [string({}), string({detune: 1})], board({}), body({})])
knob(i, "DECAY", "How long the strings ring", ["string.loss", "string2.loss"], 0.99, 0.9995)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`control`](lib-instrument.md#control), [`move`](lib-instrument.md#move), [`part_words`](lib-parts.md#part-words).

## word_of

```text
word_of(id)
```

Takes the number off an id and gives the word.

Table: Parameters of word_of

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of a part, such as "string2". |

Returns: (string) The word, such as "string".

```spl alone
use "parts"
say word_of("string2")
```

```result
string
```

See also: [`find_part`](lib-parts.md#find-part), [`part_words`](lib-parts.md#part-words).

## Related topics

- [Models of instruments](../models.md)
- [The sound of a track](../sound.md)
