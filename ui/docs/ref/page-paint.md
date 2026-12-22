# The Paint a picture that plays page

<!-- reference -->

PAINT is the drawing editor of the VID page. It makes pictures of 320 by 200 pixels, with 1 to 64 frames and a palette of 256 colours. A painting plays on a layer of the picture, or serves as a sprite in MOTION.

Use PAINT to draw a still picture, a title or a short animation, to retouch a photograph, or to make a sprite. Open it with NEW PAINT under SCENES, or with PAINT in the CREATE view. For shapes that move along a timeline, use MOTION.

The canvas is on the left, with the strip of frames under it. The right side has the name of the picture, the tools, the brushes, the colours, and one panel at a time. The names of the panels stand in a row under the colours.

Two colours are in use at any time: the drawing colour and the background colour. A press with the main mouse button draws in the first, and a press with the other button in the second. CLEAR and the shapes cut from the picture use the background colour.

The palette holds 256 colours, each chosen from 4096. All frames of a picture share it. Colour 0 is the key: on a layer with the blend KEY, the layers below show through it. It is the number that counts, so another black in the palette covers what is below.

Every stroke is one step of undo. A painting is part of the song and uses clip memory: 64,000 bytes for a frame.

## Drawing a picture for a layer

To draw a painting and place it in the song:

1. Stop playback.
2. Choose NEW PAINT under SCENES on the VID page.
   An empty canvas opens.
3. Click a tool.
4. Click a colour in the palette.
   The large swatch shows it.
5. Draw on the canvas.
6. Type a name in the field at the top.
7. Click TRY IN SEQUENCE.
   STAGE opens with the painting as a preview.
8. Click PLACE SCENE.
   A clip appears on the layer and bar shown.

## Making an animation

To make a picture that moves with the beat:

1. Draw the first position of the figure.
2. Turn on ONION.
3. Click + FRAME.
   A copy of the frame follows it.
4. Click CLEAR.
   The canvas is empty, and the first position shows in a tint.
5. Draw the next position.
6. Repeat steps 3 to 5 for each position.
7. Set LOOP to 1 BEAT.
8. Click PLAY.
   The frames loop on the canvas.

## Painting behind a shape

To paint around something without covering it:

1. Click the colour of the shape in the palette.
2. Click PROTECT.
   A dot marks the colour in the palette.
3. Click another colour.
4. Paint across the shape.
   The shape stays, and the paint goes behind it.
5. Click FREE ALL.
   All colours can be painted again.

## Repeating a part of the picture

To use a part of the picture as a brush:

1. Press B.
2. Drag a box around the part.
   It becomes the brush, and DRAW MODE changes to MATTE.
3. Click the canvas where you want a copy.
   The part appears there.
4. Click COLOUR to draw its outline shape in one colour.

## Flying in a title

To animate words that arrive from a distance:

1. Click TEXT in the row of panels.
2. Type the words in the field.
3. Click AS A BRUSH.
   The words become the brush.
4. Click FLY in the row of panels.
5. Click SWOOP IN.
   Outlines on the canvas show the path.
6. Click DRAW THE FLY.
   The frames appear in the strip.
7. Click PLAY.
   The words fly in.

## Making a gradient in the palette

To fill a run of the palette with colours between two others:

1. Click the first colour of the run with the other mouse button.
   It becomes the background colour.
2. Click the last colour of the run.
   It becomes the drawing colour.
3. Click PALETTE in the row of panels.
4. Click TRY RAMP.
   The canvas shows the new colours.
5. Click SPREAD.
   The gradient replaces the colours between the two.

## Using a photograph

To turn a photograph into a frame of the picture:

1. Click PHOTO in the row of panels.
2. Click IMPORT A PHOTO.
3. Choose a PNG or JPEG file.
   The canvas shows it in the colours of the picture.
4. Drag the photograph to frame it.
5. Set COLOURS and CONTRAST.
   The canvas shows each change.
6. Click KEEP.
   The photograph becomes the frame.

## The parts of the page

### Animate

Place: The strip of frames under the picture.

PLAY flips through the frames, and works when there are two or more. LOOP is how long all the frames last: FREE, the default, follows the frame rate, and 1 BEAT to 16 BEATS follow the song. ONION shows the frame before in blue and the frame after in pink. SET DEFAULT shows the painting on a layer that has no clip. A thumbnail selects its frame.

Commands: [`paint.onion`](cmd-paint.md#paint-onion), [`paint.beats`](cmd-paint.md#paint-beats), [`paint.air`](cmd-paint.md#paint-air).

### The picture

Place: The top of the right side.

CANVAS, or the V key, hides the tools, and TOOLS brings them back. The field is the name. Beside it are the list of paintings, + for a new one, a copy, and delete. The arrows, or [ and ], go from frame to frame. + FRAME copies the frame, up to 64, and - FRAME removes it. CLEAR fills the frame with the background colour.

Commands: [`paint.focus`](cmd-paint.md#paint-focus), [`paint.step`](cmd-paint.md#paint-step), [`paint.new`](cmd-paint.md#paint-new), [`paint.slot`](cmd-paint.md#paint-slot), [`paint.frame`](cmd-paint.md#paint-frame), [`paint.addFrame`](cmd-paint.md#paint-addframe), [`paint.delFrame`](cmd-paint.md#paint-delframe), [`paint.clear`](cmd-paint.md#paint-clear).

### The tools

Place: On the toolbar or beside PAINT on the touch screen.

Seventeen buttons choose what a press on the canvas does. Point at one to read its name. DRAW follows the pointer. AIRBRUSH sprays dots, more of them while the pointer rests. TEXT puts down the words of the TEXT panel. PICK takes the colour under the pointer. MAGNIFY enlarges twice at each press, and at 4X returns to the whole picture.

Commands: [`paint.tool`](cmd-paint.md#paint-tool), [`paint.stroke`](cmd-paint.md#paint-stroke), [`paint.pick`](cmd-paint.md#paint-pick), [`paint.magnify`](cmd-paint.md#paint-magnify).

### Shapes

Place: THE TOOLS.

LINE, CURVE, BOX and OVAL draw an outline with the brush. SOLID BOX, SOLID OVAL and SHAPE fill the shape with the drawing colour. An oval grows from its middle. SHAPE closes a line that you draw by hand. TV ROUND, in the TOOL panel of the ovals, makes a circle look round on a television.

### Fills

Place: THE TOOLS.

FILL colours the area of one colour that you press. DITHER fills it with dots of the drawing colour on the background colour, and LEVEL, 0 to 16, is how many. GRADIENT fills it with colours of the palette in order. RANGE is 2 to 32 colours, 8 by default. The direction is DOWN, UP, RIGHT, LEFT, OUT or IN. DITHER blends the steps.

### Brushes and draw mode

Place: Under the tools.

Six round brushes, of 1 to 9 pixels, and four square ones, of 2 to 8. A brush that you pick up joins the row. COLOUR draws the shape of the brush in the drawing colour. MATTE draws the brush in its own colours, without its background. REPLACE draws all of it, background included.

Commands: [`paint.brush`](cmd-paint.md#paint-brush), [`paint.mode`](cmd-paint.md#paint-mode).

### The colours

Place: Under the brushes.

Click a colour to draw in it. Click with the other mouse button to set the background. The two swatches, or the X key, exchange them. PROTECT keeps the pixels of the drawing colour safe from every tool, and CLEAR. You can protect several colours. INVERT makes only the protected colours paintable. FREE ALL ends the protection.

Commands: [`paint.exchange`](cmd-paint.md#paint-exchange), [`paint.protect`](cmd-paint.md#paint-protect), [`paint.invertMask`](cmd-paint.md#paint-invertmask), [`paint.freeMask`](cmd-paint.md#paint-freemask), [`paint.fg`](cmd-paint.md#paint-fg), [`paint.bg`](cmd-paint.md#paint-bg).

### The panels

Place: At the bottom of the right side.

TOOL, BRUSH, TEXT, FLY, PALETTE, CYCLE, TV and PHOTO show one panel at a time. TOOL has the settings of the tool in use. For DRAW it has SPACING, 1 to 128 pixels between stamps. A brush of several frames adds FORWARD, REVERSE and BOUNCE. For the airbrush it has SIZE, 2 to 40 pixels, and FLOW, 1 to 32 dots.

Commands: [`paint.panel`](cmd-paint.md#paint-panel), [`paint.opt`](cmd-paint.md#paint-opt).

### The brush you pick up

Place: BRUSH in the tools, or the B key, and the BRUSH panel.

Drag a box over the picture, and that part becomes the brush. FRAMES, 1 to 64 in the TOOL panel, picks up a moving brush. CUT OUT leaves the background colour behind. The BRUSH panel flips the brush, turns it, doubles or halves it, colours it and outlines it. HANDLE says where you hold it. CLIP ART opens the icons of the library.

Commands: [`paint.pickup`](cmd-paint.md#paint-pickup), [`paint.grab`](cmd-paint.md#paint-grab), [`paint.brushFlipX`](cmd-paint.md#paint-brushflipx), [`paint.brushFlipY`](cmd-paint.md#paint-brushflipy), [`paint.brushTurn`](cmd-paint.md#paint-brushturn), [`paint.brushDouble`](cmd-paint.md#paint-brushdouble), [`paint.brushHalve`](cmd-paint.md#paint-brushhalve), [`paint.brushColour`](cmd-paint.md#paint-brushcolour), [`paint.brushOutline`](cmd-paint.md#paint-brushoutline), [`paint.brushHandle`](cmd-paint.md#paint-brushhandle).

### Magnify

Place: The BRUSH panel.

1X shows the whole picture, 2X half of its width and 4X a quarter. The scale changes the view and not the picture. At 2X and 4X four arrows beside the scale move the view.

Commands: [`paint.zoom`](cmd-paint.md#paint-zoom), [`paint.pan`](cmd-paint.md#paint-pan).

### Text

Place: The TEXT panel.

Sets one line of up to 40 characters. FACE is the typeface. SIZE is the height of the capitals, 7 to 100 pixels, 24 by default. OUTLINE, 0 to 3 pixels, and SHADOW, 0 to 8, are in the background colour. The TEXT tool puts the words down where you press. AS A BRUSH turns them into the brush.

Commands: [`paint.text.words`](cmd-paint.md#paint-text-words), [`paint.text.face`](cmd-paint.md#paint-text-face), [`paint.text.size`](cmd-paint.md#paint-text-size), [`paint.text.outline`](cmd-paint.md#paint-text-outline), [`paint.text.shadow`](cmd-paint.md#paint-text-shadow), [`paint.text.brush`](cmd-paint.md#paint-text-brush).

### Fly

Place: The FLY panel.

Moves the brush through three dimensions and draws it at each step, a frame a step. SPIN IN, FLY ACROSS, TUMBLE, CARD FLIP, ZOOM AWAY, REVOLVE, SPIRAL and SWOOP IN set all the controls at once. Outlines on the canvas show the path. DRAW THE FLY draws it from the frame shown, as one step of undo. The play button shows the result.

Commands: [`paint.move.preset`](cmd-paint.md#paint-move-preset), [`paint.move.draw`](cmd-paint.md#paint-move-draw), [`paint.move.play`](cmd-paint.md#paint-move-play).

### Fly: the path

Place: The FLY panel, the rows of numbers.

X and Y are the point HERE. FROM HERE starts the move there, and TO HERE ends it there. PLACE lets you click the point on the canvas. DX and DY are the distance in pixels, and DZ the depth: below 0 is nearer. EYE, 64 to 1024, sets the perspective. TURN X tips the brush, TURN Y turns it and TURN Z spins it, up to 3600 degrees.

Commands: [`paint.move.x`](cmd-paint.md#paint-move-x), [`paint.move.y`](cmd-paint.md#paint-move-y), [`paint.move.dx`](cmd-paint.md#paint-move-dx), [`paint.move.dy`](cmd-paint.md#paint-move-dy), [`paint.move.dz`](cmd-paint.md#paint-move-dz), [`paint.move.turnX`](cmd-paint.md#paint-move-turnx), [`paint.move.turnY`](cmd-paint.md#paint-move-turny), [`paint.move.turnZ`](cmd-paint.md#paint-move-turnz), [`paint.move.eye`](cmd-paint.md#paint-move-eye), [`paint.move.way`](cmd-paint.md#paint-move-way), [`paint.move.place`](cmd-paint.md#paint-move-place).

### Fly: the steps

Place: The FLY panel, the lower rows.

STEPS is 1 to 64, 24 by default. TRAILS draws up to 64 earlier steps with each one. HOLD adds up to 63 frames at rest. RAMP uses up to 32 palette colours in turn, with DRAW MODE at COLOUR. EVEN, IN, OUT and BOTH set the easing. CYCLIC makes the frames loop without a seam. STILL draws every step in one frame.

Commands: [`paint.move.steps`](cmd-paint.md#paint-move-steps), [`paint.move.ease`](cmd-paint.md#paint-move-ease), [`paint.move.cyclic`](cmd-paint.md#paint-move-cyclic), [`paint.move.trails`](cmd-paint.md#paint-move-trails), [`paint.move.still`](cmd-paint.md#paint-move-still), [`paint.move.hold`](cmd-paint.md#paint-move-hold), [`paint.move.ramp`](cmd-paint.md#paint-move-ramp).

### Palette

Place: The PALETTE panel.

Sets the drawing colour as a point in a cube of RED, GREEN and BLUE, each 0 to 15. MORE shows the three bars. SPREAD fills the colours between the drawing colour and the background with a gradient. TRY RAMP and TRY CYCLE show it first, and ORIGINAL returns.

Commands: [`paint.gun`](cmd-paint.md#paint-gun), [`paint.colour`](cmd-paint.md#paint-colour), [`paint.rampPreview`](cmd-paint.md#paint-ramppreview), [`paint.spread`](cmd-paint.md#paint-spread).

### Copy, swap and ready palettes

Place: The PALETTE panel.

COPY puts the drawing colour in the place of the background colour. SWAP exchanges the two and their pixels, so the picture looks the same. DEFAULT is the palette of a new picture. GREYS has 16 greys, 16 of each. TV SAFE is the default palette with colours that a television signal can carry.

Commands: [`paint.copyColour`](cmd-paint.md#paint-copycolour), [`paint.swap`](cmd-paint.md#paint-swap), [`paint.palette`](cmd-paint.md#paint-palette).

### Cycle

Place: The CYCLE panel.

Turns a run of the palette round while the picture plays, so that still pixels seem to move. ADD A CYCLE makes one from the background colour to the drawing colour, and a number selects one. FROM and TO are the ends of the run. RATE is the steps in A SECOND or A BEAT. UP and DOWN set the direction. PREVIEW shows the cycle on the canvas.

Commands: [`paint.cycleRange`](cmd-paint.md#paint-cyclerange), [`paint.cycleAdd`](cmd-paint.md#paint-cycleadd), [`paint.cycleDel`](cmd-paint.md#paint-cycledel), [`paint.cycleSet`](cmd-paint.md#paint-cycleset), [`paint.cycleFrom`](cmd-paint.md#paint-cyclefrom), [`paint.cyclePreview`](cmd-paint.md#paint-cyclepreview).

### The tv

Place: The TV panel.

SAFE AREAS draws frames for what every set shows: ACTION, 90%, TITLE, 80%, or BOTH. SHOW THE KEY draws colour 0 as a checker. TWITTER marks rows where a line one pixel high flickers on an interlaced set. Colours too bright or too strong for a television signal have a mark. MAKE SAFE moves each of them toward its own grey.

Commands: [`paint.guides`](cmd-paint.md#paint-guides), [`paint.key`](cmd-paint.md#paint-key), [`paint.twitter`](cmd-paint.md#paint-twitter), [`paint.makeSafe`](cmd-paint.md#paint-makesafe).

### Photo

Place: The PHOTO panel.

IMPORT A PHOTO reads a PNG or JPEG file. RETOUCH THIS FRAME takes up the frame that is shown, and PHOTO DISK opens the photographs of the library. KEEP makes the photograph this frame, as one step of undo, and CANCEL drops it. Drag the photograph to choose the part that shows.

Commands: [`paint.photo.import`](cmd-paint.md#paint-photo-import), [`paint.photo.take`](cmd-paint.md#paint-photo-take), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep), [`paint.photo.drop`](cmd-paint.md#paint-photo-drop).

### The photo settings

Place: The PHOTO panel, once a photograph is in.

DITHER is NONE, 4 X 4, 8 X 8 or DIFFUSE. PICTURE'S uses the palette as it is, and ITS OWN makes one of 2 to 255 COLOURS, 32 by default. BRIGHT and CONTRAST are -100 to 100. POSTER leaves 2 to 16 levels. ZOOM is 100 to 800%. FILL cuts what does not fit, FIT shows it all and STRETCH distorts it.

Commands: [`paint.photo.set`](cmd-paint.md#paint-photo-set).

## Related topics

- [Pictures that hear the music](../pictures.md)
- [Scenes, layers and transitions](../video.md)
