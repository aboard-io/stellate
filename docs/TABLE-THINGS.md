# Building a thing for the Table

What the Table is, and its rules: [TABLE.md](TABLE.md). This says how to put a new thing on it, in a folder of its own, without
touching anything else. The fan is the example: read `ui/table/things/fan/` and `src/stellate88/table/Fan.h` beside this.

## In short

1. Make `ui/table/things/NAME/` with `thing.spl`, `look.js` and `page.json`. If you like, `start.json`.
2. If it sounds or moves, make `src/stellate88/table/Name.h`.
3. `node tools/table-things.mjs` tells the page and the engine about it. Run `node tools/l10n-build.mjs` for its words, then `sh wasm/build.sh` for the engine.
4. Make `tests/table/NAME.test.mjs`, which begins with `standard('NAME')`.
5. `node tools/table-things.mjs --check NAME` says what is missing. `node tests/table/NAME.test.mjs` says what is wrong.
6. Open `#lab:table`, stand it there, and look at it at 390 and 1280 pixels, by day and moving.

The menu to add it, its dials, its handles, its strings, saving, undo, the list for people who cannot use the picture, and the
script commands are then all there. You write none of them.

A thing knows the table and no other thing. If it needs to know who is beside it, the table is missing something: wind, knocks,
falling, strings, belts, notes and time are meant to be enough. Four files are written by the tool and will conflict when two
people have each added something: take either side, and run it again.

## `thing.spl`: what it is

One line for each fact, in words. A `#` starts a remark; `@title` and `@about` are read.

| Line | Says |
| --- | --- |
| `# @title Fan` | its name |
| `# @about …` | one plain sentence, 130 letters at most |
| `thing fan v1` | its id: the folder's name |
| `knob SPEED = 64` | where a dial rests, 0 to 100 |
| `control SPEED "Speed" linear 0 25 "turns/s" "…"` | a dial: its name, how it goes (`linear`, `exp`, `choice`), what 0 and 100 mean, the unit, a hint |
| `mark SWEEP 25 "1 bar"` | a named place on it. A dial with marks is shown as buttons |
| `switch KEYS "Keys turn it" "…"` | on or off |
| `main SPEED` | the dial that is reached for first |
| `group "Blades" SPEED NEAR` | what stands together. Every dial is in a group |
| `handle SPEED up` | pulling the thing up and down in the picture turns this |
| `handle SWEEP across` | and pulling it sideways, this |
| `in "…"`, `out "…"` | an end a string can be tied to, four of each at most |
| `belt X Y HIGH R` | it turns: where the wheel is that a belt goes round, and joins it to another that turns |
| `native fan` | its half of the engine is `Fan.h` |
| `stands 22 30 42` | how large it is: along the way it looks, across, and high, in centimetres |
| `solid cylinder X Y LOW R HIGH` | what of it is in the way of the others, in centimetres from its middle, up from the floor. As many as it takes |
| `solid box …W D HIGH`, `sphere …R`, `capsule …R LONG` | the others there are, each with X Y LOW first; `tests/table/solid.test.mjs` holds it against what is drawn |
| `weighs 2400` | grams. A heavy thing shoves a light one |
| `price 1.2` | hundredths of one processor core. The test measures it |
| `preset "Summer" SPEED 64 NEAR 70` | the first is what people hear first |
| `prints` | it calls `w.hit()`: what it strikes can be written down as notes on a new track |
| `only one` | a table has one of these at most |
| `when knocked "…"` | the five questions |

**The five questions.** What happens when it is `knocked`, `blown` on, `wet`, `tied` to something, and left `alone`? Every
thing answers all five. "Nothing." is an answer, and has to be written. What it says, it does: the answer and the code are read
side by side.

The tool puts the English words of `thing.spl` and the name from `start.json` in
`ui/locales/en/table-things.ftl`. Translate the same keys in your locale.
A preset keeps its original name in scripts even when the menu shows a translation.

Dials are 0 to 100 in the song. Your code sees what they mean, in the unit you gave, gliding when they are turned.

## `src/stellate88/table/Name.h`: how it moves and sounds

A class called after the file, derived from `Thing`. The first remark in the file says why it is not in SPL. It includes
`World.h`, and from `src/stellate88` whatever sound-making parts it wants. It may add new ones there, if they are of use to more
than this thing. It is asked for two separate things.

**Movement**: `step(World&)`, once every 16 samples, in the same order everywhere. All that moves is in one plain struct, given
by `body()` and `bodySize()`, 1024 bytes at most: no pointers, no vectors. The table copies it, puts it back when the song jumps,
and steps on from there with nobody listening (`w.silent`). `begin()` is how it stands at the start of a round. Movement never
looks at the sound: that is why a jump, a live take and an export come to the same place.

**Sound**: `play(World&, in, out, n)`, 1 to 16 samples. It may read the body, and keeps what it likes: delay lines, filters. Give
memory out in `provision(rate)`, never in `play`. `w.into` is how far into the step you are, so movement can be drawn smoothly
between `was` and `is`. `quiet()` says nothing would be heard if nothing came in; the table then stops asking for sound, and
costs nothing. End every tail: a thing that is never quiet is never free.

| Asked of a thing | When |
| --- | --- |
| `knocked(w, how)` | a blow came through the wood. 1 is a fist beside it. Pass it on with `w.knock(0.3f * how, w.deep)` |
| `blows(w, p)` | what wind do you make at `p` (from your own place)? A pure look, asked often, by anyone |
| `wetted(w, grams)` | Water lands on your highest solid under a pour. Try `tabletop.pour x=0 y=0 grams=20` at the start of each round. |
| `turned(w, rev)`, `turns()` | a belt: how fast the other end goes, and how fast you do |
| `meets(w, body)` | something loose has reached you. `true` if you have dealt with it, else it bounces off your outline |
| `key(w, note, how)`, `held(w, down)` | the track's notes, if yours is the chosen thing |
| `tell(numbers)` | up to twelve numbers for your picture, some twenty times a second |

| The table gives | |
| --- | --- |
| `w.dial(D::SPEED)` | a dial, as it is meant (`using D = dials::fan;`) |
| `w.me()`, `w.dt`, `w.sr` | where you stand and which way you look; seconds in a step; samples in a second |
| `w.pos16`, `w.inc16`, `w.running` | the song's place in sixteenths, how far it goes in a sample, and whether it runs. What keeps to bars reads this |
| `w.key`, `w.scale` | the song's key and scale |
| `w.wind(p, w.self)` | the wind at a place, without your own body in the way. What stands between shelters |
| `w.heard(p)` | In `play`, the first `n` samples of a mono block at point `p` in table centimetres. Only other untied sources sound here. As at the room microphones, distance softens and delays them. Allow at least one step for sound to arrive. |
| `w.knock(how)` | you have struck the wood. The rest feel it, later and less |
| `w.pour(x, y, grams)` | water comes down there. What stands there is `wetted`; `false` if nothing does |
| `w.letGo(body)`, `w.takeBack(body)` | a loose thing goes to the table for good, or comes back. Sixteen at most, for everybody |
| `w.hit(note, how, when)` | this could be written down as a note. `when` is samples into the step |
| `w.dice(n)`, `w.drift(what, t)` | chance: the same number for the same question in the same song. There is no other |

## `look.js`: how it is drawn

One call, `S88TableLook('fan', { ends, shapes, draw })`. It draws from what it is given and keeps nothing: no page, no clock, no
chance of its own. The top of `ui/table/stand.js` lists all it may use.

`shapes(K)` is asked once. `K.lathe`, `K.box`, `K.tube` and `K.sheet` make shapes in centimetres, y up, facing along x. `K.join`
makes several into one. Each name you return is one thing to draw, so join whatever moves together and is of one material: six
parts are plenty, ten are the most.

`draw(P, t)` is asked every frame. `P.part(name, material, colour, {x, y, z, turn, tip, roll, size, glow})`; `P.in({…}, () => …)`
for what hangs on something that turns; `P.light` for a glow. `t.v('SPEED')` is a dial, `t.told[i]` and `t.eased(i)` what `tell`
said, `t.goes(i, j)` an angle that runs on smoothly, `t.loud` how loud it is. With `t.still` nothing shakes for its own sake.

- Materials: `wood enamel rubber paper metal steel tin oxide glass felt skin water string cord dark marble lamp blur`. Colours have names too. Use them, so
  that all of it is one room's furniture.
- What sounds is seen in the material: `how: [a, b, c]` on a part, always from `t.told`, never from a clock. A metal smears, a
  `skin` bulges, a `string` is as wide as it swings, `water` rings. The top of `ui/tape-materials.js` says what the numbers are.
- `lift(t)`, beside `draw`, is how far off the floor it hangs, if it does.
- **Orange means sound.** Nothing else is orange, and whatever is orange is as bright as it is loud.
- True sizes. The right parts in the right places, made as they would be made. Nothing with a face, no labels, no brands.
- It is funny because it is true. One idea, done properly. If you are adding a second joke, take it out.

`ends` says where on it the strings are tied: `{ in: [[x, y, z]], out: [[x, y, z]], wheel: [x, y, z, r] }`.

## `page.json` and `start.json`

`page.json` is its record in the Synth Book: a sentence, what makes the sound, what shapes it and what it stands on, how to play
it, a question to listen for, three things that define it (each with a dial that takes it away, and what is then measured),
two strange presets, and its relatives.

`start.json`, if there is one, is a whole table that shows it at its best: `{ "id", "name", "from": "TRACK" or "KEYS", "things":
[{ "slot", "kind", "x", "y", "turn", "set" }], "strings": [[from, end, to, end, level, belt]] }`. It joins the others under
"Start from". Slots `in` and `out` are the way in and the way out.

## The test

`tests/table/harness.mjs` has the engine and the measures. `standard('NAME', { note, silent, set, edge })` puts to it what is
asked of everything: the five questions, the same sound twice, in blocks of any size and after a jump, no more than it may give
with every dial at any place, no click when a dial is turned, the price it says, silence when it is left `silent`, and no harm
from a knock or a wind. Then say what only yours does, as numbers: `rms`, `swell`, `swing`.

Before you call it done: is it as loud as what goes in, within a decibel or so? Does the first preset sound good with the first
note? Can it be played with one thumb? Would you leave it on the table?
