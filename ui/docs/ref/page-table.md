# The CUBE page

<!-- reference -->

CUBE is the page of the wavetable sets. A set is a row, a square or a cube of single waves, called frames, and an oscillator moves among them. On this page you draw frames, see a whole set, and make paths through it.

A frame is one cycle of a wave, 256 points long. A set with eight frames in a row has one direction, X. A set of 4 x 4 x 2 frames has three, X, Y and Z, and is a cube. A set of your own holds up to 64 frames, and up to 4 on a side of a cube.

The point is the place where the operator reads the set. Between two frames the sound is a blend. A route, an envelope or a path moves the point while a note sounds.

The page shows one set and one operator. PLAY ON puts the set on the operator, and OPERATOR says which one plays it. The five views, at the left, are five ways to see or change the same set.

The sets of the library cannot be changed. The duplicate button makes a copy that belongs to the song.

## Playing a set from the gallery

To hear a cube of waves at once:

1. Click GALLERY.
2. Click PLAY on a set.
   It goes on the operator and a note sounds.
3. Click CUBE and drag the point while you hold AUDITION.
   The tone changes with the place.

## Drawing a wavetable

To make a set from your own waves:

1. Click + in the top row.
   A set with one sine frame opens.
2. Click DRAW and drag across the frame to change its wave.
3. Click FRAME in the strip to add another, and draw that one.
4. Click PLAY ON.
   The operator now moves between your frames.

## Building a wave from harmonics

To set the partials of a frame:

1. Select a frame of your own set and click DRAW.
2. Click ONE.
   The wave is a sine, and only the first bar is up.
3. Raise the third, fifth and seventh bars.
   The wave becomes hollow, like a clarinet.
4. Click NORM to bring it to full height.

## Changing a set of the library

To start from a set that you cannot change:

1. Choose the set in the menu of the top row.
2. Click the duplicate button.
   A copy with a name of its own opens, and belongs to the song.
3. Draw on its frames.
   A set with more than 64 frames is too large to copy, and the button says so.

## Making the tone move on each note

To send the point along a path:

1. Click PLAY ON, so that the operator plays this set.
2. Click CUBE, then NEW under PATHS.
3. Click in a picture to add each place.
4. Hold AUDITION.
   The point walks from place to place while the note sounds.
5. Drag the time written on a leg to make it slower.

## Turning a sound into a cube

To make a set from the sound of the track:

1. Open GENERATE and choose RESAMPLE TO CUBE.
2. Wait for the new set to open.
   Its frames are waves taken from the sound over time.
3. Click PLAY ON to play them from an oscillator.

## The parts of the page

### The top row

Place: the top of the page.

The back arrow returns to SOUND. The menu chooses the set. GENERATE makes a set from a script of the cube library, from the first eight frames, or from the sound of the track. The + makes a set with one sine wave, and the two sheets copy this one. A set of your own also has its name and a bin. Hold AUDITION to hear a note.

Commands: [`table.back`](cmd-table.md#table-back), [`table.set`](cmd-table.md#table-set), [`table.new`](cmd-table.md#table-new), [`table.copy`](cmd-table.md#table-copy), [`table.rename`](cmd-table.md#table-rename), [`table.delete`](cmd-table.md#table-delete).

### Play on

Place: the right end of the top row.

Puts the set on the operator selected on SOUND. The letter on the button, A to D, says which one.

Commands: [`table.use`](cmd-table.md#table-use).

### The views

Place: the five buttons beside the title.

DRAW shows one frame to draw. 3D shows every frame as a row of hills. CUBE shows the set in four pictures. GRID lays the frames flat, one layer at a time. GALLERY lists sets that are ready to play.

Commands: [`table.view`](cmd-table.md#table-view).

### The strip of frames

Place: the row of small waves under the top row.

Every frame in order. Click one to select it, and turn the wheel to see more. Its small arrow, or a right-click, has DRAW IT, MORPH TO HERE and PLAY FROM HERE. On a set of your own, FRAME adds one. The three buttons at the right duplicate the frame, delete it or move it one place on.

Commands: [`table.frame`](cmd-table.md#table-frame), [`table.page`](cmd-table.md#table-page), [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.morphTo`](cmd-table.md#table-morphto), [`table.playFrom`](cmd-table.md#table-playfrom), [`table.addFrame`](cmd-table.md#table-addframe), [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.delFrame`](cmd-table.md#table-delframe), [`table.moveFrame`](cmd-table.md#table-moveframe).

### Draw

Place: the large picture, in the DRAW view.

The selected frame. Drag across it to draw, with one of three brushes: smooth, steps (sixteen flat ones) or pencil. NEW WAVE replaces the frame with a sine, saw, square, triangle or noise. NORM raises it to full height, INV turns it upside down and REV plays it backwards.

Commands: [`table.tool`](cmd-table.md#table-tool), [`table.draw`](cmd-table.md#table-draw), [`table.shape`](cmd-table.md#table-shape), [`table.frameOp`](cmd-table.md#table-frameop).

### Harmonics

Place: under the drawing, in the DRAW view.

Sixteen bars, one for each of the first sixteen harmonics. Drag them to build the wave. ONE leaves the first only, which is a sine. 1/N sets each to one over its number, which is a saw.

Commands: [`table.harmonics`](cmd-table.md#table-harmonics).

### Cube

Place: the four pictures, in the CUBE view.

WIRE, FRAMES, SLICES and RIBBON show the same set at once. Drag the point in any of them to move the operator. Click an empty place to add a place to the path, and drag a place to move it. Drag WIRE to turn it, and double-click to square it. KEEP stores an older path in PATHS.

Commands: [`morph.move`](cmd-sound.md#morph-move), [`paths.fromMorph`](cmd-paths.md#paths-frommorph).

### Grid

Place: the large picture, in the GRID view.

The frames flat, X across and Y up. If the operator plays this set, a click moves its point. If not, a click selects a frame. The bar under a cube moves the point along Z, or chooses the layer you see.

Commands: [`table.place`](cmd-table.md#table-place), [`table.layer`](cmd-table.md#table-layer).

### Operator

Place: the panel at the right.

The point of the operator, with a bar for each direction of the set, 0 to 127, and the number of frames. NEW CUBE makes a set of 2 x 2 x 2 from the first eight frames and gives it to the operator.

Commands: [`table.newCube`](cmd-table.md#table-newcube).

### Gallery

Place: the GALLERY view.

Sets that are ready to use, each drawn from its own waves. PLAY puts one on the operator and plays a note. A set made by a script says MAKE until the script has run. The LFO shapes go to LFO 1, and the harmony cube opens CHORDS.

Commands: [`cube.try`](cmd-op.md#cube-try), [`cube.make`](cmd-op.md#cube-make).

### Automorph

Place: the pictures of a set, and MORPH on the small display.

An automorph is an older kind of path that belongs to one operator. A new path is made with NEW under PATHS, at the right. A song with an automorph shows it as a path, and KEEP stores it in PATHS. On the small display (LO-RES), AIM adds its places, ON plays it, and CLEAR removes it.

Commands: [`table.aim`](cmd-table.md#table-aim), [`table.aimAt`](cmd-table.md#table-aimat), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.on`](cmd-sound.md#morph-on), [`morph.loop`](cmd-sound.md#morph-loop), [`morph.clear`](cmd-sound.md#morph-clear).

### The legs

Place: the path in the pictures, and MORPH on the small display.

A leg is the way from one place to the next. Its time is written on the line. Drag the number across to change it. On the small display each leg is a row with its time in milliseconds. One button locks it to the tempo and another removes it. FROM is where the path starts.

Commands: [`morph.time`](cmd-sound.md#morph-time), [`morph.sync`](cmd-sound.md#morph-sync), [`morph.delLeg`](cmd-sound.md#morph-delleg), [`morph.from`](cmd-sound.md#morph-from), [`morph.point`](cmd-sound.md#morph-point), [`morph.leg`](cmd-sound.md#morph-leg).

### From a script

Place: no control: a script (SPL) or the console.

The command table.put writes a whole set at once: its name, its frames of 256 numbers from -1 to 1, and its sides. A set of the same name in the song is replaced. The cube library calls it for you when a script makes a cube from a function.

Commands: [`table.put`](cmd-table.md#table-put).

## Related topics

- [The sound of a track](../sound.md)
- [A sound with three directions](../cubes.md)
- [Modulation](../modulation.md)
- [Wave sets](ref-wavetables.md)
- [Oscillator waves](ref-waves.md)
- [The CUBES page](page-cubes.md)
- [The SOUND page](page-sound.md)
- [Wavetable commands](cmd-table.md)
- [Path commands](cmd-paths.md)
- [The cube library](lib-cube.md)
