# The MOD page

<!-- reference -->

A route takes a source and sends it to a destination by an amount. The sources are the LFOs, the mod envelope, the amp envelope, velocity, the key, the mod wheel, a random value, a lane and the singer. A destination is almost any control of the sound. A sound has up to thirty-two routes.,The page edits the selected track's sound, or on a drum track the selected pad's. Its name is at the top.,You can also start a route from a control on any page: right-click it and choose MODULATE. INIT, at the top right, resets the LFOs, the mod envelope and the routes.

## Add vibrato

To do this:

1. Click + on the VOICE group. A new route appears, from LFO 1.
2. Choose PITCH as its destination.
3. Raise the amount a little: a few cents is enough.
4. On LFO 1, set RATE, and DELAY so the vibrato comes in after the note starts.

## Blend two LFO shapes, and let the blend move

To do this:

1. In an LFO panel, click SAW UP in the row of shapes under the cycle. The point goes there.
2. Drag the point toward SQUARE. Between two shapes the LFO is a blend of them: the cycle over the row shows it.
3. Press WANDER on the strip under the panels. The shape now wanders along the row as the song plays.
4. Or press REC and drag the point: the gesture is the path, and it loops.

## Make the filter wah in time

To do this:

1. Click + on the FILTER group and choose CUTOFF.
2. On LFO 1, set SYNC to a note length.
3. Set the route's amount. Below zero it moves the other way.

## Let the mod wheel bring in the effect

To do this:

1. Make a route as usual.
2. Set its VIA to MOD WHEEL.
3. The route now does nothing until the wheel moves up.

## Draw your own LFO

To do this:

1. Set an LFO's SHAPE to DRAWN.
2. Drag across the steps to draw them.
3. Raise GLIDE to smooth the steps.

## Areas and controls

### INIT

the top right of the page.

Resets the LFOs, the mod envelope and every route of this sound.

See also: [`mod.init`](cmd-modulation.md#mod-init).

### LFO 1 TO LFO 4

the four panels across the top.

Each LFO's face is its shape: a cube for most, a picture for S&H, SMOOTH RANDOM and GLIDE S&H, steps for DRAWN. Its title counts the routes that use it. SHAPE lists the shapes. SYNC is FREE, or a note length or bars at the tempo; when FREE, RATE sets the speed. DELAY fades it in after the note starts. DEPTH is how much the routes get. KEY restarts it on each note; UNI swings it from 0 to 1.

See also: [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.delay`](cmd-modulation.md#lfo-delay), [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.uni`](cmd-modulation.md#lfo-uni).

### DRAWN STEPS

an LFO panel whose SHAPE is DRAWN.

The picture becomes a row of steps: drag across them to draw. The third button switches between sixteen and thirty-two steps. GLIDE, beside DEPTH, smooths each step into the next; it is there for DRAWN and GLIDE S&H.

See also: [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.glide`](cmd-modulation.md#lfo-glide).

### THE LFO'S CUBE

the top of each LFO panel, and REC and WANDER on the strip under the panels.

Every shape but the random ones and DRAWN is a place in the LFO SHAPES cube: sine, triangle, saws, square, pulse, steps, bounce, expo. Click one to go there; drag between two to blend them. The cycle at the point is drawn over the row. SET puts the LFO in another set of waves. WANDER, REC or RETRACE makes a path its shape walks while the song plays, a route to LFO 1 SHAPE.

See also: [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.wander`](cmd-modulation.md#lfo-wander), [`lfo.record`](cmd-modulation.md#lfo-record).

### MOD ENVELOPE

the panel at the top right.

An envelope for modulation, set as an operator's is: drag the corners, or set A, D, S and R. It moves nothing until a route uses MOD ENV as its source.

### MOD MATRIX

the lower half of the page.

The routes, gathered by what they move: an operator, the voice, the filter, the envelopes, the LFOs, the track's mix, the inserts and more. Only groups with a route are shown. ADD ROUTE adds one to any group, from LFO 1; the + on a group's header adds another there. On SOUND, drag an LFO from the VOICE panel onto a control to route it.

See also: [`mod.add`](cmd-modulation.md#mod-add).

### A ROUTE

each entry in the matrix.

First line: the source, an arrow, and the destination. Second line: the group, VIA, and the button that removes the route. Third line: the amount. VIA scales the route by a second source, as the mod wheel scales vibrato. The amount is in the destination's own unit where it has one: cents for pitch, semitones for the cutoff, dB for a level.

See also: [`mod.src`](cmd-modulation.md#mod-src), [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.group`](cmd-modulation.md#mod-group), [`mod.via`](cmd-modulation.md#mod-via), [`mod.amt`](cmd-modulation.md#mod-amt), [`mod.remove`](cmd-modulation.md#mod-remove).

### PATHS

PATHS under the LFOs; drawn through an oscillator's cube on SOUND; a script.

A path moves a point through a cube by itself, place to place, each in its time. With a loop point it goes round; with a release point a held note waits. A sound has four; each is three sources, PATH n X, Y and Z. PATHS lists them, each with its cube: drag one onto a control and its X moves it, onto a cube oscillator's cube and the point walks it.

See also: [`path.add`](cmd-paths.md#path-add), [`path.remove`](cmd-paths.md#path-remove), [`path.place`](cmd-paths.md#path-place), [`path.addPlace`](cmd-paths.md#path-addplace), [`path.delPlace`](cmd-paths.md#path-delplace), [`path.point`](cmd-paths.md#path-point), [`path.set`](cmd-paths.md#path-set), [`path.tool`](cmd-paths.md#path-tool).

### A ROUTE FROM A SCRIPT

no control: a script (SPL) or the console.

mod.wire joins a source to a destination by an amount in one step: src="LFO 1" dst="CUTOFF" amt=60. If a route already joins the two, its amount changes; else the first free route is used. The cube library's drive() wires LFOs and paths to a cube's point this way.

See also: [`mod.wire`](cmd-modulation.md#mod-wire).
