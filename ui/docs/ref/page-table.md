# The CUBE page

<!-- reference -->

A wave set is frames, each one cycle of a wave. A TABLE operator on SOUND plays a set from a point in it, blending the frames around it, so moving the point changes the tone smoothly.,Some sets are cubes: frames laid out along three directions, X, Y and Z, each with its own name. The operator then has a point in the cube, and the frames around it blend.,The sets in the ROM are fixed. You can make sets of your own, or copy one to change it. The page opens from a TABLE operator on SOUND; the back arrow, or Esc, returns there.,The AUTOMORPH moves the operator along a path by itself, starting again on each note. On a cube its legs are a path drawn through it, like a sound's paths.

## Draw a wavetable of your own

To do this:

1. Click + in the top row: a new set with one sine frame.
2. Choose the DRAW view and draw on the frame.
3. Click FRAME in the strip to add another, and draw that one.
4. Click PLAY ON OPERATOR to hear it on the selected operator.

## Build a frame from harmonics

To do this:

1. Select a frame in the strip and choose the DRAW view.
2. Click ONE to start from a sine.
3. Drag the HARMONICS bars up to add brightness.

## Make the tone move by itself

To do this:

1. Make sure the operator plays this set.
2. Click AIM, then click frames in the order to visit them.
3. Click AIM again, then ON.
4. Choose LOOP to keep it going while the note holds.

## Explore a cube

To do this:

1. Choose GALLERY and click PLAY on a cube.
2. In the CUBE view, drag the point in any picture, and play.
3. Click in a picture to lay a path; turn the AUTOMORPH ON to hear it walk.

## Areas and controls

### THE TOP ROW

the top of the page.

The back arrow returns to SOUND. SET chooses the set. GENERATE makes a set: from a script of the cube library, a cube of the first eight frames, or the sound resampled. The + makes a set with one sine, the next button copies this one. Your own set has a name and a delete button. PLAY ON OPERATOR puts the set on the operator.

See also: [`table.back`](cmd-table.md#table-back), [`table.set`](cmd-table.md#table-set), [`table.new`](cmd-table.md#table-new), [`table.copy`](cmd-table.md#table-copy), [`table.rename`](cmd-table.md#table-rename), [`table.delete`](cmd-table.md#table-delete), [`table.use`](cmd-table.md#table-use).

### THE STRIP OF FRAMES

the row of small waves under the top row.

Every frame of the set in a row. Click one to select it; a scroll bar appears when they do not all fit. The selected frame has a small arrow for its menu (a right-click opens it too): DRAW IT, MORPH TO HERE and PLAY FROM HERE. On a set of your own, FRAME adds a frame, up to eight. The buttons at the right duplicate, delete or move the selected frame.

See also: [`table.frame`](cmd-table.md#table-frame), [`table.page`](cmd-table.md#table-page), [`table.drawFrame`](cmd-table.md#table-drawframe), [`table.morphTo`](cmd-table.md#table-morphto), [`table.playFrom`](cmd-table.md#table-playfrom), [`table.addFrame`](cmd-table.md#table-addframe), [`table.dupFrame`](cmd-table.md#table-dupframe), [`table.delFrame`](cmd-table.md#table-delframe).

### THE VIEWS

the five buttons at the left, under the strip.

DRAW shows one frame to draw. 3D shows every frame as a waterfall. CUBE shows the set every way at once: WIRE, FRAMES, SLICES and RIBBON. GRID lays the frames flat, a layer at a time. GALLERY is the ready cubes.

See also: [`table.view`](cmd-table.md#table-view).

### DRAW

the large picture, in the DRAW view.

The selected frame, large. Draw on it with the mouse, with one of three brushes: smooth, steps (sixteen flat steps) or pencil. NEW WAVE replaces the frame with a plain sine, saw, square, triangle or noise. NORM makes it full height, INV turns it upside down, REV reverses it.

See also: [`table.tool`](cmd-table.md#table-tool), [`table.draw`](cmd-table.md#table-draw), [`table.shape`](cmd-table.md#table-shape), [`table.frameOp`](cmd-table.md#table-frameop).

### HARMONICS

under the drawing, in the DRAW view.

Sixteen bars, the harmonics of the frame: drag them up and down to build the wave. ONE leaves only the first, a sine. 1/N sets each to one over its number, a saw.

See also: [`table.harmonics`](cmd-table.md#table-harmonics).

### CUBE

the four pictures, in the CUBE view.

The set four ways at once: WIRE, FRAMES, SLICES, RIBBON. Drag the point or a place of a path; click to add a place. The PATH the operator names is edited; with none, an older AUTOMORPH's legs are: a click adds one, a drag moves its end, and KEEP on the strip puts it in the song's PATHS. Drag WIRE to turn it, double-click to square it on.

See also: [`morph.move`](cmd-sound.md#morph-move), [`paths.fromMorph`](cmd-paths.md#paths-frommorph).

### GALLERY

the GALLERY view.

Ready cubes, each drawn live: the machine's sets, the ones made as they play, the LFO shapes, cubes made by scripts and the harmony cube. PLAY puts one on the operator (or LFO 1) and plays a note; a script's cube not made yet has MAKE, which runs its script first. The harmony cube opens CHORDS.

See also: [`cube.try`](cmd-op.md#cube-try), [`cube.make`](cmd-op.md#cube-make).

### GRID

the large picture, in the GRID view.

The frames flat, X across and Y up, with the operator's point on them. When the operator plays this set, a click moves its point there; otherwise a click picks a frame. On a cube, the bar underneath sets the point along Z, or picks the layer shown when the operator plays another set.

See also: [`table.place`](cmd-table.md#table-place), [`table.layer`](cmd-table.md#table-layer).

### OPERATOR

the panel at the top right.

The selected operator's point in the set, a slider for each direction the set has, and how many frames the set holds. NEW CUBE makes a 2 x 2 x 2 cube from the set's first eight frames and gives it to the operator.

See also: [`table.newCube`](cmd-table.md#table-newcube).

### AUTOMORPH

the cube, the frames and LO-RES's MORPH.

An automorph is an operator's own path between frames. Beside the set are the song's PATHS, the one set of path tools: NEW, or drag one onto the cube. An automorph already there is drawn as a path and kept into PATHS by KEEP. LO-RES's MORPH sets one by AIM (tap frames), ON, what happens at its end, and CLEAR; the typed commands do the same.

See also: [`table.aim`](cmd-table.md#table-aim), [`table.aimAt`](cmd-table.md#table-aimat), [`morph.aimPoint`](cmd-sound.md#morph-aimpoint), [`morph.on`](cmd-sound.md#morph-on), [`morph.loop`](cmd-sound.md#morph-loop), [`morph.clear`](cmd-sound.md#morph-clear).

### THE LEGS

LO-RES's MORPH, and the path in the picture.

One line a leg of the automorph, on LO-RES's MORPH. Its time is in milliseconds; the metronome button syncs it to the tempo instead. The last button removes the leg. On a cube, FROM sets where it starts and each leg's three numbers where it goes. The times are also written on the path in the picture: drag one across to change it.

See also: [`morph.time`](cmd-sound.md#morph-time), [`morph.sync`](cmd-sound.md#morph-sync), [`morph.delLeg`](cmd-sound.md#morph-delleg), [`morph.from`](cmd-sound.md#morph-from), [`morph.point`](cmd-sound.md#morph-point), [`morph.leg`](cmd-sound.md#morph-leg).

### FROM A SCRIPT

no control: a script (SPL) or the console.

table.put writes a whole set at once: its name, its frames (256 numbers each, -1 to 1) and its sides. A set of the song's with that name is written over. The cube library does this for you: use "cube", then cube("wave", [4, 4, 2], a_function) works out every corner and puts the set in the song.

See also: [`table.put`](cmd-table.md#table-put).
