# The MOD page

<!-- reference -->

MOD is the page where the parts of a sound move by themselves. It holds four LFOs, a mod envelope, four paths and the routes that join them to the settings they move.

An LFO is a wave too slow to hear as a tone. It is used to move something else: the pitch for vibrato, the level for tremolo, the filter for a slow sweep.

A route joins a source to a destination by an amount. The source is what moves, such as LFO 1 or the mod wheel. The destination is the setting that is moved, such as the pitch or the cutoff. A sound has 32 routes.

The sources are on the upper half of the page and the routes on the lower half. A source does nothing until a route uses it. The settings belong to the sound, so they are saved with it as a preset.

The other ways to move a setting are a lane under the notes, which belongs to a pattern, and automation, which runs over the whole song.

## Adding vibrato

To make the pitch of a held note move:

1. Click ADD ROUTE and choose the VOICE group.
   A route from LFO 1 appears.
2. Set its destination to PITCH.
3. Raise the amount to about 10 cents.
   More than 50 cents sounds like a siren.
4. Set RATE on LFO 1.
   About 5 rounds a second is usual for a voice or a string.
5. Set DELAY to 300 ms.
   The note starts plain and the vibrato comes in after.

## Sweeping the filter in time

To make the filter open and close with the beat:

1. Click ADD ROUTE, choose the FILTER group and set the destination to CUTOFF.
2. Set the source to LFO 1 and the SHAPE of LFO 1 to SINE.
3. Set SYNC to 1/4.
   The filter makes one round a beat at any tempo.
4. Set the amount of the route.
   Below 0 the filter closes first.

## Bringing an effect in with the mod wheel

To control how much vibrato there is while you play:

1. Make a route, for example LFO 1 to PITCH, and set its amount to the most you want.
2. Set VIA to MOD WHEEL.
   The route does nothing while the wheel is down.
3. Raise the wheel.
   The amount grows with it.

## Routing by dragging

To join an LFO to a control without the matrix:

1. Open SOUND and find L1 to L4 and ENV in the VOICE panel.
2. Drag L1 onto a control, such as CUT.
   The route is made at once.
3. Open MOD.
   The route is in the matrix. Set its amount there.

## Blending two LFO shapes

To use a wave between two shapes:

1. Choose SAW UP as the SHAPE of an LFO.
2. Drag the point in the cube toward SQUARE.
   The cycle under the cube shows the blend.
3. Click WANDER on the strip to make the shape drift.
   A path appears under PATHS, and a route joins it to the LFO.

## Drawing an LFO

To write a rhythm of values:

1. Set the SHAPE of the LFO to DRAWN.
2. Drag across the steps to draw them.
   High steps push the setting up, low steps push it down.
3. Set SYNC to 1 BAR.
   The sixteen steps are then sixteenth notes.
4. Raise GLIDE to smooth the steps.

## Making harder notes brighter

To let velocity open the filter:

1. Click ADD ROUTE, choose the FILTER group and set the destination to CUTOFF.
2. Set the source to VELOCITY.
3. Raise the amount.
   A soft note stays dark and a hard note is bright.

## The parts of the page

### Init

Place: the top right of the page.

Puts back the four LFOs and the mod envelope, and removes every route of this sound. Undo brings them back.

Commands: [`mod.init`](cmd-modulation.md#mod-init).

### Lfo 1 to lfo 4

Place: the four panels across the top.

SHAPE is one of fourteen waves, from SINE to DRAWN. SYNC is FREE or a length of the song, from 4 BARS to 1/32. RATE is the speed when FREE: -64 to 127, normally 50, from one round in 50 seconds to 80 a second. KEY starts the LFO again on each note. UNI makes it swing from 0 to 1 and not from -1 to 1.

Commands: [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.uni`](cmd-modulation.md#lfo-uni).

### Delay and depth

Place: the lower part of each LFO panel.

DELAY fades the LFO in after the note starts: 0 to 5000 ms, normally 0. DEPTH is how much of the LFO reaches its routes: 0 to 100%, normally 100. The title of the panel counts the routes that use the LFO.

Commands: [`lfo.delay`](cmd-modulation.md#lfo-delay), [`lfo.depth`](cmd-modulation.md#lfo-depth).

### Drawn steps

Place: an LFO panel whose SHAPE is DRAWN.

The picture is a row of steps. Drag across it to draw them. The small button switches between sixteen and thirty-two steps. GLIDE smooths each step into the next: 0 to 100, normally 0. GLIDE S&H has the same control.

Commands: [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.glide`](cmd-modulation.md#lfo-glide).

### The lfo's cube

Place: the top of each LFO panel, and the strip under the panels.

Every shape but the random ones and DRAWN is a place in a cube of waves. Drag the point between two shapes to blend them. The cycle under the cube shows the result. SET takes the waves from another set. WANDER, REC and RETRACE, on the strip, make a path that moves the shape while the song plays.

Commands: [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.wander`](cmd-modulation.md#lfo-wander), [`lfo.record`](cmd-modulation.md#lfo-record).

### Mod envelope

Place: the panel at the top right.

An envelope with nothing of its own to move. It works when a route uses MOD ENV as its source. Drag the corners of the picture, or set A, D and R in milliseconds and S in percent. MSEG draws it as points in place of A, D, S and R.

### Paths

Place: PATHS, under the LFOs.

A path moves a point from place to place, each leg in its own time. A sound has four paths, of up to 16 places each. NEW makes one. Drag a path onto a control and its X moves the control. Drag it onto the cube of an oscillator and the point walks the path. In a route the sources are PATH 1 X, Y and Z, and so on.

Commands: [`path.add`](cmd-paths.md#path-add), [`path.remove`](cmd-paths.md#path-remove), [`path.place`](cmd-paths.md#path-place), [`path.addPlace`](cmd-paths.md#path-addplace), [`path.delPlace`](cmd-paths.md#path-delplace), [`path.point`](cmd-paths.md#path-point), [`path.set`](cmd-paths.md#path-set), [`path.tool`](cmd-paths.md#path-tool).

### Mod matrix

Place: ROUTES, the lower half of the page.

The title counts the routes, for example 3 OF 32. They are grouped by what they move: an operator, the voice, the filter, the envelopes, the LFOs, the mix, the inserts and others. Only groups in use are shown. ADD ROUTE makes one in any group, from LFO 1. The + on the title of a group adds one there.

Commands: [`mod.add`](cmd-modulation.md#mod-add).

### A route

Place: each entry in the matrix.

The first line is the source, then the destination. The second line is the group, VIA and the button that removes the route. The amount is last: -100 to 100, normally 0. It is written in the unit of the destination, such as cents for pitch or dB for a level. A value below 0 moves the other way. VIA scales the route by a second source.

Commands: [`mod.src`](cmd-modulation.md#mod-src), [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.group`](cmd-modulation.md#mod-group), [`mod.via`](cmd-modulation.md#mod-via), [`mod.amt`](cmd-modulation.md#mod-amt), [`mod.remove`](cmd-modulation.md#mod-remove).

### The sources

Place: the source menu of a route, and VIA.

MOD ENV, LFO 1 to 4, GLOBAL LFO, VELOCITY, KEY, MOD WHEEL, RANDOM, AMP ENV, LANE, SINGER, RELEASE VEL, PRESSURE, and X, Y and Z of the four paths. VELOCITY, KEY and RANDOM keep one value for each note. The others move while the note sounds.

### A route from a script

Place: no control: a script (SPL) or the console.

mod.wire joins a source to a destination by an amount in one line: src="LFO 1" dst="CUTOFF" amt=60. If a route already joins the two, its amount changes. If not, the first free route is used.

Commands: [`mod.wire`](cmd-modulation.md#mod-wire).

## Related topics

- [Modulation](../modulation.md)
- [The sound of a track](../sound.md)
- [Filters](../filters.md)
- [A sound with three directions](../cubes.md)
- [Automation](../automation.md)
- [LFO shapes and rates](ref-lfo.md)
- [Modulation destinations](ref-destinations.md)
- [Modulation sources](ref-sources.md)
- [The SOUND page](page-sound.md)
- [Envelope, LFO and modulation commands](cmd-modulation.md)
- [Path commands](cmd-paths.md)
