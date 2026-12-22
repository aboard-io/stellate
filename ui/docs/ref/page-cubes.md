# The CUBES page

<!-- reference -->

A cube is a set of things laid out in three directions, X, Y and Z, each from 0 to 127. At each corner is one thing: a wave, a chord, a bar of drums. A point in the cube gives you the thing at that place, or a blend of those around it.

Many settings belong together, and one control for each makes it hard to move between good places. A cube puts them in one picture. One drag changes three values, and a line through the picture is a movement you can keep.

The same picture is used all over the program: for waves on SOUND and CUBE, for the filter, for the shapes of an LFO, for chords, rhythms, colours and genres. What you learn on one is true of the others.

The words are few. The point is where you are. A path is a line that the point follows by itself. A view is a way to look at the cube. The rest of this chapter takes them in turn.

## Drawing a path through a wave cube

To make a tone move on every note:

1. On SOUND, set an operator to OSC with a wavetable set, and click the square at the corner of its cube.
2. Click NEW beside ITS PATH.
   The path starts where the point is.
3. Click in the cube to add places, and drag one to move it.
4. Hold a key.
   The point follows the path and the tone changes with it.

## Recording a path by hand

To keep a movement you make with the mouse:

1. Click REC on the strip of the cube.
2. Hold a key and drag the point.
   The sound follows your hand.
3. Let go.
   The movement is now a path with the same timing, and it repeats.
4. Press Cmd-Z to remove it and try again.

## Making a sound drift

To add a slow movement without drawing it:

1. Drag the point to a place you like.
2. Click WANDER on the strip.
   A path of small steps around the point appears.
3. Click SLOWER under PATHS to double its time.
4. Click WANDER again if you want another path.

## Using one path on two cubes

To move the wave and the filter together:

1. Click a path under PATHS on CUBE or MOD.
2. Drag it onto the cube of the oscillator.
3. Open the large view of the filter on SOUND and drag the same path onto it.
   Both now follow one line.
4. Move a place of the path.
   The change is heard in both.

## Locking a path to the bar

To make a path repeat in time with the song:

1. Click the path under PATHS.
2. Set BARS to 1.
   One round now lasts a bar at any tempo.
3. Choose FREE to let the path go on from note to note, or RESET to start it on each one.

## The parts of the page

### A cube

Place: SOUND, CUBE, CHORDS, NOTES, MOD, MIX.

Each dot is a corner and holds one thing. A cube of waves with four along X, four along Y and two along Z holds thirty-two. The view FRAMES lays them out flat, so that you can see each one. A cube can also have a single row or a flat square of corners.

### The point

Place: the bright dot in the cube.

The place where the cube is read now. Drag it, or press the arrow keys. Shift drags at a tenth of the speed. Between corners you hear a blend, with more of the nearest. The three values are settings like any other, so a route, a lane or an envelope can move them.

### A path

Place: a line through the cube.

A path is a list of places with a time between each two. The point follows it on every note. A path can have a loop place, where it goes round from, and a release place, where a held note waits. Click in the cube to add a place, drag one to move it, and double-click to remove it.

### Playing a path

Place: REC, RETRACE and WANDER, on the strip of a cube.

Turn on REC, or hold Cmd, and drag the point. When you let go, the movement is a path with your timing, and it repeats. RETRACE makes a path from where the point has been a moment ago. WANDER makes a slow path of its own around the point. A second click makes another.

Commands: [`paths.record`](cmd-paths.md#paths-record), [`cube.rec`](cmd-op.md#cube-rec).

### Larger

Place: the square at the corner of a cube.

Opens the cube over the whole page. Enter does the same for the cube you touched last. At the right are a field for each direction, MIX or STEP, WRAP, ORIGIN, and the PATHS of the song. The square, Escape or a click outside closes it. On the small display (LO-RES) the button is EXPAND, and BACK closes it.

Commands: [`cube.focus`](cmd-op.md#cube-focus).

### The views

Place: the small button on the strip of a cube.

WIRE is the cube in space: drag the empty part to turn it, and double-click to square it. SLICES is three flat squares, one for each pair of directions. FRAMES lays out every corner. RIBBON shows the path along time. TORUS is for a cube with a direction that wraps. Each cube remembers its view.

Commands: [`cube.view`](cmd-op.md#cube-view).

### The paths

Place: PATHS, beside the cube on CUBE and MOD.

Every path of the song, with a name and one of eight colours. Drag one onto a cube to use it. If several cubes use one path, a change to it changes them all. NEW makes one, and the buttons below copy it, delete it, and store it. MAKE gives a new path from this one: mirrored, backwards, slid, stretched, late or snapped.

Commands: [`paths.new`](cmd-paths.md#paths-new), [`paths.pick`](cmd-paths.md#paths-pick), [`paths.name`](cmd-paths.md#paths-name), [`paths.edit`](cmd-paths.md#paths-edit), [`paths.place`](cmd-paths.md#paths-place), [`paths.addPlace`](cmd-paths.md#paths-addplace), [`paths.delPlace`](cmd-paths.md#paths-delplace), [`paths.point`](cmd-paths.md#paths-point), [`paths.colour`](cmd-paths.md#paths-colour), [`paths.copy`](cmd-paths.md#paths-copy), [`paths.delete`](cmd-paths.md#paths-delete), [`paths.lay`](cmd-paths.md#paths-lay), [`paths.keep`](cmd-paths.md#paths-keep), [`paths.save`](cmd-paths.md#paths-save), [`paths.derive`](cmd-paths.md#paths-derive).

### A path's tools

Place: under the chosen path.

SLOWER doubles the time of every leg and FASTER halves it. SMOOTH makes each leg start and end gently, and a second click makes the legs straight again. The menu has other changes to the whole path.

Commands: [`paths.tool`](cmd-paths.md#paths-tool).

### A path's clock

Place: under the chosen path.

BARS is how long one round lasts, 0 to 64. It is normally 0, which keeps the times you drew. RATIO makes the path faster or slower against the others. RESET starts it from the first place on every note. FREE lets each note take it up where the last one left it.

Commands: [`paths.clock`](cmd-paths.md#paths-clock), [`paths.free`](cmd-paths.md#paths-free).

### The path of one operator

Place: ITS PATH, in the large view of an oscillator's cube.

The field chooses which of the four paths of the sound moves the point of this operator, or none. NEW starts a path where the point stands and gives it to the operator. WANDER, on the strip, does the same with a drifting path. A sound has room for four.

Commands: [`cube.path`](cmd-op.md#cube-path), [`cube.wander`](cmd-op.md#cube-wander).

### Mix or step

Place: READ, in the large view of a cube.

MIX blends the corners around the point, and is the normal choice. STEP gives the nearest corner only, so a movement comes in jumps. Waves are usually mixed. Chords are always stepped, because there is no chord halfway between two chords.

### Wrap

Place: WRAP X, Y and Z, in the large view of a cube.

A direction that wraps is a circle: after the last corner comes the first again. A path can then go round for ever with no jump. The harmony cube wraps in two directions, because thirds come back to the note they started from. TORUS shows the edges joined. WRAP is normally off.

### The origin

Place: ORIGIN X, Y and Z, in the large view of a cube.

Moves the whole cube under the point, -127 to 127, normally 0. The point keeps its place and reads something else. In the harmony cube the origin is the key of the song, so to move HOME is to change key.

### The harmony cube

Place: the GALLERY of CUBE, and CHORDS.

Every major and minor chord has a place. A step across is a major third, a step up a minor third, and the depth is major or minor. P, L and R go to a neighbour that keeps two of the three notes. A chord sequence is a path through this cube.

### The rhythm cube

Place: NOTES, RHYTHM, under MORE.

Each place is a bar of one row. HITS is how many steps sound, SYNC how far they lean off the beat, and TURN where the bar starts. More HITS keep those that are there and add others between them, so the rhythm holds together as it fills.

### The colour cube

Place: PAINT, PALETTE.

The drawing colour is a point: RED across, GREEN up and BLUE in depth, 0 to 15 each. The corners are black, white, the three colours and their mixes. The path is the gradient from the drawing colour to the background. Drag one of its places to change that colour, and double-click it to even it out.

### The feel of a genre

Place: DESIGN, GENRE, PARTS.

A genre is a place: TEMPO across, SWING up and DENSITY, the drum hits in a bar, in depth. The other dots are other genres, and a line joins those of one tradition by year. Drag the point for the tempo and swing. Along DENSITY the drums gain a hit or lose the weakest one. WANDER makes a path, which is a set list.

### The chip

Place: CHIP, the CUBE registers.

A chip voice can write the point on each tick with three registers: CUBE for X, CUBE Y and CUBE Z. A register jumps and never slides. With the chip on STEPPED, every cube is read one corner at a time, as an old sound chip changes its waves.

### On lo-res

Place: the small display: SOUND, CUBE, NOTES, MOD, CHIP.

A cube fills the screen. Its slices are at the left and its named places at the right, as buttons. Tap a name to go there, and hold it to add it to the path. REC and WANDER are below. The paths of the sound are in the bottom row: tap one to follow it and tap it again to stop.

## Related topics

- [A sound with three directions](../cubes.md)
- [Modulation](../modulation.md)
- [Filters](../filters.md)
- [Chords and voices](../chords.md)
- [Rhythm from numbers](../rhythm.md)
- [Genres and the composer](../genres.md)
- [The CUBE page](page-table.md)
- [The MOD page](page-mod.md)
- [Path commands](cmd-paths.md)
- [The cube library](lib-cube.md)
- [The cube-paths library](lib-cube-paths.md)
