# Building a thing for the Table

Add one object to the Room by defining its behavior, appearance and controls. Follow the fan example in [the UI folder](../ui/table/things/fan/) and [Fan.h](../src/stellate88/table/Fan.h). The code uses **Table** for the shared simulation and **thing** for an object in that simulation. See [the design rules](TABLE.md) before choosing a new interaction.

## In short

1. Create `ui/table/things/NAME/` with `thing.spl`, `look.js` and `page.json`. Add `start.json` for an optional preset.
2. For an object that moves or makes sound, implement `src/stellate88/table/Name.h`.
3. Run `node tools/table-things.mjs` to register it with the page and engine. Generate translations with `node tools/l10n-build.mjs` and rebuild the engine with `sh wasm/build.sh`.
4. Begin `tests/table/NAME.test.mjs` with `standard('NAME')`.
5. Run `node tools/table-things.mjs --check NAME` to find missing pieces. Run `node tests/table/NAME.test.mjs` to check behavior.
6. Open `#room` and place the object. Inspect it in daylight and in motion at widths of 390 and 1280 pixels.

The host uses the declaration to supply an Add menu entry, dials, handles, strings, save and undo behavior, script commands and an accessible list.

**Keep objects independent.** Communicate through wind, impacts, falling, strings, belts, notes and time. If the object needs to inspect its neighbor, look for a missing shared interaction.

**Merging two new objects.** Merge the source folders first. Four generated files can conflict. Regenerate them with `node tools/table-things.mjs` after merging the sources, then check both objects.

## `thing.spl`: what it is

Write one fact per line. Start a comment with `#`. The tool reads `@title` and `@about` from the file.

| Line | Says |
| --- | --- |
| `# @title Fan` | its name |
| `# @about …` | one plain sentence, 130 letters at most |
| `thing fan v1` | its id: the folder's name |
| `knob SPEED = 64` | where a dial rests, 0 to 100 |
| `control SPEED "Speed" linear 0 25 "turns/s" "…"` | a dial: its name, how it goes (`linear`, `exp`, `choice`), what 0 and 100 mean, the unit, a hint |
| `mark SWEEP 25 "1 bar"` | a named place on it. A dial with marks is shown as buttons |
| `visual` | Following controls and lanes belong to the song and drawing only. Place them after the native controls to keep engine dial indices stable. |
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
| `of oak`, `body NAME`, `part …`, `solid … moves` | what it is made of, and what of it moves by itself: [PHYSICS.md](PHYSICS.md#the-ground-what-to-build-against) |
| `body NAME breaks x`, `part … cut 1 3`, `hold …`, `solid … piece NAME` | what of it can break, and what holds it: [PHYSICS.md](PHYSICS.md#what-breaks) |
| `weighs 2400` | grams. A heavy thing shoves a light one |
| `price 1.2` | hundredths of one processor core. The test measures it |
| `preset "Summer" SPEED 64 NEAR 70` | the first is what people hear first |
| `gear COUNT 3.6 17` | it is a toothed wheel lying flat: how many steps round (a number, or a dial that says), how many centimetres a step is, how high it stands. 3.6 for all of them, so their teeth fit. `drives` at the end: it turns the others and is turned by none. `alone`: it has a weight inside, so it goes by itself and takes plain wheels round with it, and it gives way to a drive |
| `gear … reach 4.5` | what stands at its rim is at least so far out; 9.2 if you leave it out |
| `arbor X Y RATIO` | the gear stands here and not in the middle, and its rim goes by RATIO as far. As many as it has: a wheel that stands at another one changes its speed. `t.rim.arbors` has them for the drawing |
| `solid … rim` | X is measured from the wheel's rim (from 9.2 cm at the least), so it moves out as the wheel grows |
| `pins` | it holds pegs: `t.pins` in the song, `[step, height]`, 48 at most, and `w.me().pin` in the engine |
| `pins 0:100 6:50` | and these are in it when it is new, STEP:HEIGHT |
| `lever 15` | its rod ends so many centimetres beyond its rim, and moves the main dial, or one of the handles, of what stands there. In the engine `leans(w)` says how far, 0 to 100 up or down; the table adds it to the dial at every step |
| `strings 29 88` | it has strings a finger may pluck and rest on, one to a key, from the lowest key to the highest. Its look has `touch(up, t, only)` (below), and `hand()` in the engine gets PLUCK and FINGER with the key. |
| `lays bolt screw …` | what one may lay on it, in the engine's order: `lies` in the song, `[what, key, along]`, `w.me().lies` in the engine, `t.lies` in the drawing. Its look has `touch(up, t, only)`, which says what of it is under a finger ([piano-hand.js](../ui/table/piano-hand.js)) |
| `takes hole "Hole" 2 12 "mm" "…"` | something that can be put in, on or through it, and how much of it: see [An instrument on the Table](#an-instrument-on-the-table) |
| `faces 270` | how it is turned when it is put there |
| `prints` | it calls `w.hit()`: what it strikes can be written down as notes on a new track |
| `roll` | it plays a roll of paper: `t.roll` in the song and in the drawing |
| `wears` | it can be broken and mended: `t.worn` in the song, `w.me()` at the start, and `worn(to, most)` says what is broken now |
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
and steps on from there with nobody listening (`w.silent`). `begin()` is how it stands at the start of a round. When one round follows another as the song plays, `seam()` is called, which is
`begin()` unless a thing says otherwise: a clockwork does, for a wheel does not know where a round ends. Movement never
looks at the sound: that is why a jump, a live take and an export come to the same place.

**Turning together**: wheels whose rims touch are one train, and so are two on a belt. The page works out who turns whom
(`S88Tabletop.trains`) and tells the engine. Only a drive says which way round a wheel goes: one taken out of its train stands as it stood
(`sided`, which keeps a `side` with it until a drive has it again). `drive(w, from, to)` is asked of the wheel that turns a train, before any `step`: where
is your rim, in steps, before and after these samples. Then `w.rim[w.self]` has the same for every wheel, to the sample. A step
of a rim is a sixteenth wherever it is, so a wheel of 16 goes round in a bar and one of 5 crosses it. A ring of wheels that
would each have to turn both ways is jammed: its rims stand still. `w.span` is how many samples the step has.

`Pins.h` has what every wheel with pins or teeth does: `pins::Shaft` turns with the train, with a belt or by itself, and `pins::pass` says
which pins went by in this step, how high they are, how late and how far apart. `Board.h` is a small box of wood or a steel shell for
things to stand on. `Played.h` strikes and plucks the engine's own measured
instruments, a marimba's bars or a mandolin's strings, and `Press.h` is a soft blow on a bank of modes, which takes a few thousandths of a second.
`w.degree(d, octave)` is a note of the song's scale, and `w.hertz(note)` how fast it goes.

**Sound**: `play(World&, in, out, n)`, 1 to 16 samples. It may read the body, and keeps what it likes: delay lines, filters. Give
memory out in `provision(rate)`, never in `play`. `w.into` is how far into the step you are, so movement can be drawn smoothly
between `was` and `is`. `quiet()` says nothing would be heard if nothing came in; the table then stops asking for sound, and
costs nothing. End every tail: a thing that is never quiet is never free.

| Asked of a thing | When |
| --- | --- |
| `knocked(w, how)` | a blow came through the wood. 1 is a fist beside it. Pass it on with `w.knock(0.3f * how, w.deep)` |
| `blows(w, p)` | what wind do you make at `p` (from your own place)? A pure look, asked often, by anyone |
| `wetted(w, grams)` | Water lands on your highest solid under a pour. Try `room.pour x=0 y=0 grams=20` at the start of each round. |
| `turned(w, rev)`, `turns()` | a belt: how fast the other end goes, and how fast you do |
| `meets(w, body)` | something loose has reached you. `true` if you have dealt with it, else it bounces off your outline |
| `builds(w)`, `met(w, strike)` | put your bodies there; one of them met something: [PHYSICS.md](PHYSICS.md#the-ground-what-to-build-against) |
| `grip(w, me, part, note, at, to)` | a machine asks where it can take hold of a part of you. See [A hold](#a-hold-what-is-pushed-pulled-or-held) |
| `struck(w, blow)`, `spot(w, me, note, at)` | a machine has hit you, and asks where a note of yours is. See [A blow](#a-blow-what-a-machine-is-to-an-instrument) |
| `key(w, note, how)`, `held(w, down)` | the track's notes, if yours is the chosen thing |
| `tell(numbers)` | up to twelve numbers for your picture, some twenty times a second |

| The table gives | |
| --- | --- |
| `w.dial(D::SPEED)` | a dial, as it is meant (`using D = dials::fan;`) |
| `w.me()`, `w.dt`, `w.sr` | where you stand and which way you look; seconds in a step; samples in a second |
| `w.pos16`, `w.inc16`, `w.running` | the song's place in sixteenths, how far it goes in a sample, and whether it runs. What keeps to bars reads this |
| `w.key`, `w.scale` | the song's key and scale |
| `w.wind(p, w.self)` | the wind at a place, without your own body in the way. What stands between shelters |
| `w.heard(p, gives)` | In `play`, the first `n` samples of what sounds at `p`, a place on the table: see [How a thing listens](#how-a-thing-listens) |
| `w.me().place(p)` | a place on the thing, on the table |
| `w.knock(how)` | you have struck the wood. The rest feel it, later and less |
| `w.pour(x, y, grams)` | water comes down there. What stands there is `wetted`; `false` if nothing does |
| `w.bodies` | all that falls, rolls, bounces and meets. Do not reckon any of that yourself: [PHYSICS.md](PHYSICS.md#the-ground-what-to-build-against) |
| `w.letGo(body)`, `w.takeBack(body)` | a loose thing goes to the table for good, or comes back. Sixteen at most, for everybody |
| `w.blow(b)`, `w.spot(note, near, at)` | you hit what stands there; where one hits it for a note |
| `w.hit(note, how, when)` | this could be written down as a note. `when` is samples into the step |
| `w.dice(n)`, `w.drift(what, t)` | chance: the same number for the same question in the same song. There is no other |

### How a thing listens

1. In `play`: `const auto air = w.heard(w.me().place({ X, Y, HIGH }), GIVES);` is what sounds there, 1 as loud as by a string. Four places at most. Ask in every `play` or, with the dial shut, in none: where nobody asks, nothing is spent.
2. It has everything on the table, tied or not, but what a string brings you already and what your own string plays. The microphones go on hearing only what is untied, so nothing is mixed twice.
3. `GIVES` is the most of it that you give back: 0.25 if you do not say. Hold to it (the loudest answer to the loudest tone, against that tone), and no ring of things can howl: the table sees to the rest.
4. What sounds may point: `"sounds": { "at": [x, HIGH, z], "r": 10.8, "way": [0, -1, 0], "wide": 45 }` in `page.json`, `r` the opening in cm, `wide` how many degrees off `way` its highs are half as loud. Without it, all round from its middle.
5. Its test: `(await answers('NAME', { HEARS: 100 }, { at: [-60, 0], note: 48 })).render(1)` is the thing alone, beside a loudspeaker. Put it in the ring in `tests/table/hearing.test.mjs`. `quiet()` waits for what still rings.

## A blow: what a machine is to an instrument

A machine sends a strike through the `Blow` structure in `src/stellate88/table/Thing.h` and the three calls below. This interface lets any machine play or damage any instrument that accepts strikes. Neither side needs to identify the other.

| `Blow` | |
| --- | --- |
| `at` | where: on the table, in centimetres. `at.z` is as low as it can reach. What stands lower than that is missed |
| `way` | which way it goes, of length 1. Straight down if nothing is said. A kick at a leg goes along the table |
| `grams`, `speed` | how hard: what is behind it, and its centimetres a second as it lands. `joules()` is the two together |
| `sharp` | how sharp: 0 as round as a ball, 1 a blade |
| `wide`, `lies` | how many centimetres of it touch, and at what angle on the table a blade lies (`way` straight down) |
| `with` | with what: `FELT RUBBER WOOD BRASS STEEL`, or a `WRENCH`, which does not hit: it turns whatever pin is there by `twist` quarter turns. With `press` it turns nothing yet: a finger puts that key down for so many seconds, without a sound |
| `from`, `n`, `when` | whose it is, the stroke's own number for `World::some`, and how many samples into the step |
| `high`, `reach` | from how high it comes down (what hangs over that is not met, so an arm goes in under an open lid), and how far one along the table goes on |
| `met` | what it met: `World::blow` fills it in before the thing gets it. `met.at` is the place on the surface at its true height, `met.normal` which way that looks, `met.solid` which of the thing's solids, `met.part`, `.which` and `.along` which string, key or leg, for a thing that says so itself |

`w.meet(b)` asks the same without hitting anything, and `w.blow(b, -2, &met)` hands it to whoever hit. **Use `met.at` and not `at.z`**: a machine aims at 1 cm over the table
and lands on whatever is on the way. A thing whose shape is not its solids (one that leans, opens or has lost a part) answers `face()`; `PreparedPiano.h` is the example.

**The machine** calls `w.blow(b)` from its `step`. It gets the slot of what it hit, or -1: the table, or the air. `w.spot(note, near, at)`
asks what stands at `near` where one hits it for a note. `true`, and `at` is the place: that is how a row of mallets finds its notes.

**The instrument** has two calls to answer, both in its movement, so both are the same live, exported and after a jump:

    bool struck(World& w, const Blow& b) override;                      // true: it has dealt with it
    bool spot(const World& w, int me, int note, Vec& at) const override; // where one hits it for this note. me: your slot (w.put[me])

- `w.me().local(b.at)` is the place on the instrument. What is there answers: a string, a key, a bar, a skin, the case.
- Do the damage in your `body()`, always. Make the sound only if `!w.unheard(int(b.when))`, for a jump goes by in silence.
- An instrument that answers nothing is not left out. The blow comes to it as a loose body of that weight and speed (`meets`) and as a
  knock (`knocked`). Whatever a marble can play, a mallet can.
- For scale: a soft felt mallet is 12 g at 100 cm a second (0.006 J), a hard stick 25 g at 300 (0.1 J), an axe 900 g at 500 (11 J), an
  anvil from the ceiling 9 kg at 400 (72 J). Below about a twentieth of a joule hardly anything should wear, and nothing should break at once.

**Wear** belongs to whoever has it. Three rules, so that all of it feels like one table:

1. What is worn is in `body()`. It is as the song says at the start of each round (`t.worn`), then only the round's own events change it. Chance comes
   from `World::some` and the stroke's number. So a loop is ruined in the same way each time round, and so is an export.
2. It goes in steps that a person can see and hear: sound, out of tune, frayed, gone.
3. A dial `WEAR` says how easily: 0 is never. `room.mend` makes all of it new, in one press. `Put::mends` counts those presses: when it
   is not what it was, stand as you stood at the start.

## A hold: what is pushed, pulled or held

Use a **hold** for continuous contact such as a bow on a string, a finger on a fret or a hand on a slide. Renew it at every simulation step. The instrument controls all untouched parts as usual. Removing the machine releases its hold.

    enum Limb { DRUMHEAD, MOUTH, SLIDE, BOW, STOPS, PICK, WIRES };
    struct Hold { float to, how, press; };    // where that part is, how fast it goes, and how hard it is leaned on (1 as it should)

**The machine** (`Player.h` does all of this for it):

- `w.offers(part, note, near, far, at, to)`: which thing near by has such a part, where one takes hold of it for that note, and how far the part is then.
- `w.hold(slot, part, to, how, press)`: at every step.
- `w.press(slot, note, how, when)` and `w.lift(slot, note, when)`: a note goes down or comes up on a thing at that very sample, as a track's key does.
  The thing gets `key()`, and finds the note in `w.down`. It cannot tell a machine from a track, and need not.

**The instrument** has one call to answer, and one question to ask where it moves that part itself:

    bool grip(const World& w, int me, Limb part, int note, Vec& at, float& to) const override;   // false: I have no such part
    if (Hold h; w.held(SLIDE, h)) b.slide = h.to;                                                 // somebody has it

### A player

A machine that plays an instrument note by note, and wears out: `src/stellate88/table/Player.h`, `S88Works.player` in its look, `plays()` in its test. Its first three dials are `WEAR`, `WORN` and
`NOISE`, in that order. The six there are, and what they measure: docs/table/players.md.

### A machine

`src/stellate88/table/Machine.h` has what the five of them share. `machine::Works` is asked for the next stroke from the wheel's rim, never from a
counter, so a jump finds it with its arm where it would have been: `EVERY`, `AT`, `THREES`, `LOOSE` and `WAITS` are its dials. `works.step(w, every, at, loose, waits, f)` calls `f`
as the blow lands. `works.jarred(w, how, loose)` in `knocked`, and `works.runsDown(w, click)` after `step`, let it be disturbed and run down; `Works::clears` says how high an arm's joint must
stand to pass over the rim before it. `machine::Clatter` is its own iron. In the look `S88Works` (`ui/table/works.js`) draws the drive, the chain, the snail with its roller, and the latch. The tower is `K.tower(r, top, belt)`, and `t.stroke(secs)` is 1 with the arm up and 0 as it lands. `tests/table/machines.mjs` puts a machine beside
a piano. What a machine reaches with may pass over an instrument, so it is no `solid`; `tests/table/solid.test.mjs` has a list of those.

`tests/table/blows.test.mjs` hits every thing on the Table with every kind of blow. Yours is in it as soon as its folder is there.

`src/stellate88/table/Rough.h` is what any blow sounds like that is not a note: `contact` is some uneven touches, `rattle` what is loose and hops until it lies. `w.pins(near, far, to, most)` lists the tuning pins of
whatever stands there (`Thing::pins`), and a `WRENCH` with `Blow::key` and `string` turns just that one. A snapped string is a small knock at its bridge.

## `look.js`: how it is drawn

Register the drawing with `S88TableLook('fan', { ends, shapes, draw })`. Draw from the supplied state. Keep the result independent of the page, wall clock and random numbers so playback and export agree. The top of `ui/table/stand.js` lists the available helpers.

`shapes(K)` is asked once. `K.lathe`, `K.box`, `K.tube` and `K.sheet` make shapes in centimetres, y up, facing along x. `K.join`
makes several into one. Each name you return is one thing to draw, so join whatever moves together and is of one material: six
parts are plenty, ten are the most.

`draw(P, t)` is asked every frame. `P.part(name, material, colour, {x, y, z, turn, tip, roll, size, glow})`; `P.in({…}, () => …)`
for what hangs on something that turns; `P.light` for a glow. `t.v('SPEED')` is a dial, `t.told[i]` and `t.eased(i)` what `tell`
said, `t.goes(i, j)` an angle that runs on smoothly, `t.loud` how loud it is. With `t.still` nothing shakes for its own sake.

- Materials: `wood enamel rubber paper metal steel tin oxide glass felt skin water string cord dark marble lamp blur`. Colours have names too. Use them, so
  that all of it is one room's furniture.
- What it is really made of: any name of [the table of materials](MATERIALS.md), `P.part('bell', 'brassLacquered')`, with no colour, or a colour to
  tint it. A new thing uses these. `node tools/materials.mjs` writes the page's and the engine's copy after a change to `ui/table/materials.json`.
- What a person may make of something else: `made BAR "Bars" 37 rosewood glass springSteel` in `thing.spl` (its name, how many there are, the
  usual, the others). The look draws it of `t.made('BAR', which)` and says where it is in `parts(t)`: `[{ part, at, r }]`. The engine asks
  `w.me().of(part, which)`, which is `stuff::NONE` while it is the usual, and then changes nothing: with its usual materials a thing is the same to
  the last bit. The song's step is `room.make`. Only where a person would wonder, and only what is then heard.
- What sounds is seen in the material: `how: [a, b, c]` on a part, always from `t.told`, never from a clock. A metal smears, a
  `skin` bulges, a `string` is as wide as it swings, `water` rings. The top of `ui/tape-materials.js` says what the numbers are.
- A gear is told `t.rim`: `at` (how far its rim has gone, in steps, smooth from frame to frame), `sign` (which way round), `teeth`
  (the angle its teeth stand at, so they are in the gaps of the next wheel's), `steps`, `r`, `arm`, `pace`. Draw with `K.gear`. `more(K, name)`,
  beside `shapes`, makes a part when it is first asked for, for wheels of many sizes.
- `lift(t)`, beside `draw`, is how far off the floor it hangs, if it does.
- **Orange means sound.** Nothing else is orange, and whatever is orange is as bright as it is loud.
- True sizes. The right parts in the right places, made as they would be made. Nothing with a face, no labels, no brands.
- It is funny because it is true. One idea, done properly. If you are adding a second joke, take it out.

`ends` says where on it the strings are tied: `{ in: [[x, y, z]], out: [[x, y, z]], wheel: [x, y, z, r] }`.

## `page.json` and `start.json`

`page.json` is its record in the Synth Book: a sentence, what makes the sound, what shapes it and what it stands on, how to play
it, a question to listen for, three things that define it (each with a dial that takes it away, and what is then measured),
two strange presets, and its relatives.

**The near view.** `near` in `page.json` is the place that a player touches, and how much of the thing is in sight there:

    "near": { "at": [0.5, 35, 5.6], "wide": 25, "high": 31, "from": 0, "down": 12, "phone": { "wide": 20 } }

`at` is a place on the thing as its look has it (`[x, HIGH, z]`, centimetres), and comes to stand in the middle of the picture. `wide` and `high` are
how many centimetres about it are seen, whatever the size of the picture. `from` is the side it is seen from, in degrees: 0 from where its z
goes to, 90 from where its x goes to, -90 from behind that, where one sits at the keys of a piano. Leave it out, and a look with `front` is seen from 0, one
that `sits` from -90, and any other from where the eye is. `down` is from how high, in degrees (14 if it does not say). `phone` has what differs on a narrow picture.
The camera goes there when the thing is opened alone and when it is pressed twice. A press outside it, or its name at the top, goes back.
So choose the place where what plays it meets it, with the first grips in sight, and look at it at 1440 and at 390 pixels.

`start.json`, if there is one, is a whole table that shows it at its best: `{ "id", "name", "from": "TRACK" or "KEYS", "things":
[{ "slot", "kind", "x", "y", "turn", "set" }], "strings": [[from, end, to, end, level, belt]] }`. It joins the others under
"Start from". Slots `in` and `out` are the way in and the way out.
More of them are `start-NAME.json` beside it, each a table of its own. `"brings"` may say `bpm`, `key`, `scale`, and `patch`: a whole sound
that the track then has, for a table that hears it. It has to be the project's own.

**A thing that both plays and listens** asks `sung(w)` (`Rung.h`) in `key()`: where the track's own sound plays on the Table, its notes are that
sound's, and nobody strikes the thing with them.

## An instrument on the Table

Any instrument the engine models can stand here: a trombone, a cello, a snare drum. The piano was the first. What follows is
what they share, so that a hammer that was made for one can be used on all of them.

**The body** is drawn at its true size, from the same few numbers the engine has (how long the slide is, where the bell is).
**The exciter** is drawn too: lips, bow, plectrum, stick. The track's notes play it, and the parts that move are those a player
would move, where he would move them. **What is done to it** goes into the model as a length, a mass, an opening or a force. It is
never an effect behind the model.

| What it takes | How it is written in the song | How the engine gets it |
| --- | --- | --- |
| **A setting**: the slide held by hand, a mute, how high the water stands, a bell taken off, a peg let loose | a dial | `w.dial(D::WATER)`. It glides, it can be drawn over time, and it has one Undo |
| **Something put in, on or through it**, as many as twelve: a hole, a dent, marbles, a coin, a brick | `lies`: `[what, how much, where 0 to 100]`, by `room.lay`, `.carry` and `.lift` | `w.me().lies`: `what` in the order of the `takes` lines, `key` how much, `at` where, 0 to 1 |
| **A blow** | nothing: it is a touch, or a machine's. A hammer of its own that strikes in time is a dial | `struck(w, Blow)`, `hand(w, HIT, …)` |
| **A knock, a wind, water poured** | as everything on the Table | `knocked`, `blows`, `wetted` |

`takes hole "Hole" 2 12 "mm" "Drilled through the wall."` in `thing.spl` says one thing that can be put there: its name, how much of it
there can be, the unit and a hint. The menu, the dials of what is there, saving and undo follow from that line. (`lays` is the
piano's own word for the same list: there the number is a key.)

**A blow** is the same from a machine, a hand and a hammer of the instrument's own: see [A blow](#a-blow-what-a-machine-is-to-an-instrument).
A machine's comes as `struck(w, blow)`, with its place on the table. A tap of a finger comes as `hand(w, HIT, part, at, how)`: `part` counted as
the look counts its `grips`. An instrument makes one thing of both. What a blow ruins is wear, and kept as that chapter says. What a person
put there on purpose (a hole, a dent) is in `lies`, and is still there at the start of each round.

**In the model.** `src/stellate88/Deeds.h` has one plain struct, `Deeds`: how much shorter the bore is, what stands in it and
where, what shakes the player's lips. `kind::Ctl::deeds` points to it, or to nothing. With nothing the model is, to the last bit, the
one that the presets play: `tools/engine-same.mjs` holds the build before and the build after against each other, note by note. A model reads what applies to it and ignores the rest.

Parts to start from: `Walls` in `Deeds.h` puts holes, dents and masses on a delay line, whether a tube's or a string's. `Bore.h` is a tube that nobody blows, and what it answers to a sound from outside. `Rung.h` is a body that rings
when it is hit, and `Fizz` in it is air coming up through water. `Played.h` strikes the measured bars, and hands each its `Deeds`. A skin
(`Struck.h`) takes no `Deeds`: it is given to every blow, so a changed copy of it is the changed drum (`table/Snare.h`). Six stand as examples:
`Trombone.h`, `Clarinet.h`, `Saxophone.h`, `Cello.h`, `Guitar.h`, `Snare.h`, `Marimba.h`. One with a place for each note says where in `spot()`, and another
machine's mallets then find it.

**What it gives back.** `tell()` for the twelve numbers its picture needs (how far the slide is out, where the bow is), and `more()` for
many small ones.

**Open to the hand.** `grips(t)`, beside `draw`, lists what can be taken hold of. It is drawn blue, and nothing else is.

    { at: [x, y, z], dial: 'SLIDE', by: [dx, dy, dz] }   pulled along by, the dial goes from 0 to 100
    { at: [x, y, z], dial: 'BELL', tap: true }           a tap takes it to its next mark
    { at: [x, y, z], lies: 2, from: [...], to: [...] }   the third thing that lies there: drawn along from-to it moves
    { at: [x, y, z], part: 0, r: 12 }                    a blow lands here: a tap strikes it. The longer the press, the harder

The nearest one to the finger, as it is seen, gets it. `ui/table/grip-hand.js` does the rest, for every instrument.

Parts that stand nearer to one another on the picture than a fingertip is wide (44 px: pegs, screws, seen from afar) need nothing of their own: the
first touch on one brings them closer under that finger until they are apart. The same finger moves on to the one it wants, which says its name
(`t.taken` in the look: draw that one lighter), rests there a moment and has hold of it. tests/browser/near.mjs does that at 390 px.

`wires(t)`, beside `grips`, lists the strings that a finger may pluck: `{ key, name, a: [x, y, z], b: [x, y, z] }`. A tap plucks the nearest. A finger that is
drawn across them plucks each as it passes it, as hard as it is quick. The engine gets `hand(w, PLUCK, key, along, how)`, `along` from a to b, 0 to 1. `thing.spl` says `strings LOWEST HIGHEST`.

A grip with `edge: true` is one that is worked while the other hand plays (the mute on the electric clavichord). When the picture is so near that it is outside
it, it stands at the left edge as a slider, for a second finger. For a thing with keys, what `touch` says of a key may have `vel` (how hard, 1 to 127) and `deep` (cm inside
its edge: a finger that slides changes keys only when it is well onto the next).

## The test

Start with `standard('NAME', { note, silent, set, edge })` in `tests/table/harness.mjs`. It exercises the five interactions, checks repeated playback across block sizes and seeks, and measures level limits, control clicks and processing cost. It also checks silence under `silent` and behavior after impacts and wind.

Add a test for the feature unique to your object. Use `rms`, `swell` or `swing` to give the expected change a measurable range.

Finish by listening and playing. Compare input and output loudness to within about a decibel. Try the first note of the first preset. Check that you can play it with one thumb.