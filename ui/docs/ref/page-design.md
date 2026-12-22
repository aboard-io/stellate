# The DESIGN page

<!-- reference -->

Follow a signal from IN to OUT. A cable carries it between boxes called nodes. Try adding a filter. As you connect it, the DSP-88 compiles the patch. The cycle count shows how much of the chip's budget it needs for each sample.,Choose Use to put a music effect on the selected track. In Mix, look for the USER insert. Its controls come from the design. In an SPL effect, inputB reads the selected track as mono audio. With no track connected it reads zero. Test if hasInputB to tell a quiet track from an empty socket. If the patch fails to compile, the track plays dry while you fix it.,Open Munching Squares in Script under Pictures. Preview it, then change XOR to OR and preview again. Watch where the squares meet. Run puts the new pattern on channel 1. Undo restores the channel.,Open Rings in Video Effect Design. In Microcode, read down the Each column. Width stays the same for the whole frame. X changes with each column and Y with each row. Distance needs both, so the chip works it out for every pixel. Point at a step to trace its inputs.,A mangle can change a note or make a new one. Open Euclid in Mangler Design. Watch the hits in the preview as you change their number. Choose Use to add the mangle to the pattern.,Try Drawbar organ in Script under Voices. Tap Preview if you see only the code. Press Hear. Lower the 16-foot drawbar and listen again. Can you still hear the low pitch when its bar disappears?,In Voice Design, IN travels from 0 to 1 over one cycle. OUT supplies the wave. A voice with a Shape control prints sixteen waves along its range. Use puts the set on the selected operator. Deleting the design leaves its waves in Table.

## Hear the harmonics in one note

To do this:

1. Choose a melodic track. In Script, open Voices and choose Drawbar organ. On the small display, tap Preview.
2. Press Hear. Read the bars below the wave from left to right. The first is the fundamental. The next two vibrate twice and three times as fast.
3. Lower the 8-foot drawbar to zero. Press Hear again. Which bar went quiet? Put the drawbar back, then try the same thing with the 16-foot drawbar.
4. Raise Upper and listen again. The new bars show harmonics 4, 6 and 8. Which setting would leave more space for a singer?
5. Reset to compare with the starting sound. Run keeps the settings in Design. Use puts the organ on the selected operator.

## Follow one wave through Plasma

To do this:

1. In Script, open Pictures and choose Four waves. Press Preview.
2. Pause on a bright patch. Raise Slant to 128 to shift the diagonal wave half a turn.
3. Reset the picture. Try Bend instead. Which colour bands curve around the others?
4. Choose another layer to try its seed. Save Scene keeps this version in Video. Run replaces the picture on that layer.

## Trace the edge of a lava lamp

To do this:

1. In Script, open Pictures and choose Lava. Preview, then pause.
2. Set Swirl to zero. Pick one pool. Bring Swirl back up and watch how the waves bend its edges.
3. Move Rim from 250 to 128. Which part of the pool changes colour?
4. Find the RAMP named inside near the end of the script. Change its start from 150 to 175. Preview again. The rim covers more of the pool.
5. Choose Save Scene to keep this version. For a lighter background, Lava Lamp in Scenes uses three chip cycles per pixel. Lava uses four.

## Shape the water in Sundown

To do this:

1. Open Script, choose Pictures, then Sundown. Press Preview. Pause with the sun reflected in the water.
2. Turn Swell down to zero. Do the strips line up with the sun? Raise Swell slowly and watch the edge break up.
3. Play the picture. Switch Reflection off and back on. Which parts of the picture move?
4. On the small display, tap the code icon. Find the design.control lines and change the group named Water to Sea in both places. Preview again.
5. Choose Save Scene. In Video, choose a bar in Sequence and place Sundown there. Undo the placement. Can you still find Sundown in Scenes?

## What makes the spiral turn?

To do this:

1. In Script, open Pictures and choose Spiral. Press Preview and pause. Trace one stripe with your finger.
2. Switch Spiral off. Can you follow that stripe back to where you started?
3. Press Play. Raise Drift and watch the centre. Set Bands to one, then four. Which would you put behind a title?
4. Open Marble and press Preview. Switch Hold colour on. Move Slant slowly, then release Hold colour. What moves each time?

## Separate forward motion from spin

To do this:

1. Open Through the tube in Script under Pictures. Press Preview.
2. Turn up Twist and follow a single check from the centre to the edge.
3. Switch Rings on. What still moves? Try Twist again.
4. Turn Rings off and pause. Widen the opening. Where are the checks packed closest together?

## Change the walls of a tunnel

To do this:

1. Open Script, choose Pictures and preview Petals. Widen the opening until you can count the petals. Switch Rings on. Which way does your eye travel now?
2. Open Marquee. Switch Diamond on and raise Bulb until the lights meet. Lower it until you can see four corners again.
3. Pause Brickwork. Set Twist and Stagger to zero. Raise Stagger to 16 and watch every other row shift half a brick. Resume the preview.
4. Save a scene and put it under a title in Sequence. Lower the picture layer's opacity until the lettering is easy to read.
5. Each design costs five cycles per pixel before mixing. If the motion starts to skip, the built-in Tunnel uses three.

## Find the fold in a moving picture

To do this:

1. In Script, open Pictures and choose Mirror. Press Preview.
2. Use the channel button to find a picture with movement. Try PLASMA. The button changes the channel in the script.
3. Pause. Switch between Source and Effect, or tap FX on the small display. Which half of the picture stayed still?
4. Compare the cycle counts. Mirror adds one cycle for each pixel it reflects or keeps.
5. Run puts Mirror on that channel. Undo brings the previous effect back.

## Make a tremolo

To do this:

1. In Script, open Effects and choose Tremolo. Tap Preview on the small display.
2. Press Dry. Now raise Depth to 100% and press Effect. Listen for the buzz fading to silence once a beat.
3. Turn Pulse to 2x. Press Effect again. What doubled, the pitch or the number of swells?
4. Press Run, then Use to put that pulse on the selected track.

## Plug a cable

To do this:

1. Click an output on the right of a box.
2. Click an input on the left of another box.

## Write a mangle

To do this:

1. On SCRIPT, write a first line: mangle OCTAVES. Write a last line: end.
2. Between them, name a knob and where it starts: knob CHANCE = 50.
3. Then say what the note becomes: note = pick(dice(index) < CHANCE, note + 12, note).
4. A formula reads note, vel, start, len, index, bar and root, and your knobs. A note of -1 is no note.
5. RUN makes the design. On MANGLER DESIGN it is a patch, shown AS WRITTEN IN SPL, and USE plays it.

## Areas and controls

### VOICE PREVIEW

Script, Open, Voices.

Open Drawbar organ. On the small display, tap Preview. The line shows one cycle of sound. Each bar below it measures one harmonic. Turn Upper up and press Hear. Which bars appear? Choose an operator letter. USE ON replaces that operator and opens the new wave in Table. Undo restores the previous sound. On the small display choose Run, then Use.

### EFFECT PREVIEW

Script, Open, Effects.

Open Echo. On touch, tap Preview. Compare Dry and Effect. The lines mark beats. Move Delay from 4/16 to 3/16. Does the echo arrive before the beat? In Duck, press B HIT. Watch the lower trace dip. Raise Release to stretch the dip. Switch B off to compare. ADD TO saves the effect and opens it on the chosen track in Mix. On touch, choose Run, then Use. Undo reverses both edits.

### SCRIPT CONTROLS

the preview in SCRIPT.

Open Pictures in Script and preview Sundown. Switch Reflection off. The sun stays in the sky while the water goes dark. Find the three design.control lines. Each names a control, puts it in a group and connects it to a chip setting by number. Try moving Swell above Reflection. Preview again to see the new order.

See also: [`design.control`](cmd-design.md#design-control).

### TOOLS AND DESIGNS

the left.

Open Effects in Script and run Tremolo. Run builds the design. Use adds it to the selected track. In Mix, change Depth and try bypass to compare the pulses with the original sound. You can use one design on several tracks, pads and groups. Each copy has its own settings. Deleting the design leaves those slots dry. Undo restores them together.

See also: [`design.tool`](cmd-design.md#design-tool), [`design.prog`](cmd-design.md#design-prog), [`design.newMenu`](cmd-design.md#design-newmenu), [`design.new`](cmd-design.md#design-new), [`design.openMenu`](cmd-design.md#design-openmenu), [`design.open`](cmd-design.md#design-open), [`design.rename`](cmd-design.md#design-rename), [`design.remove`](cmd-design.md#design-remove).

### THE PATCH

the middle.

The boxes and their cables. Drag a box by its title. Click an output, then an input, to plug a cable; click a plugged input to pull its cable. Amber cables carry signal, blue ones carry control. ADD adds a box; the bin removes the one picked. In SPL, design.dsp builds a patch like this from lists of nodes and wires.

See also: [`design.addMenu`](cmd-design.md#design-addmenu), [`design.add`](cmd-design.md#design-add), [`design.select`](cmd-design.md#design-select), [`design.move`](cmd-design.md#design-move), [`design.removeNode`](cmd-design.md#design-removenode), [`design.wire`](cmd-design.md#design-wire), [`design.unwire`](cmd-design.md#design-unwire), [`design.dsp`](cmd-design.md#design-dsp).

### THE NODE, THE KNOBS, THE MICROCODE

the right.

Open an effect with the pencil in Mix. ON shows the insert you picked: choose another copy to adjust or bypass it. For shared SPL effects, choose This insert or All. For a pad or group, play the song and try Solo. Below are the instructions the DSP runs and how much time they take: HIDE folds them away, MICROCODE brings them back. PATH draws the way the sound goes.

See also: [`design.param`](cmd-design.md#design-param), [`design.knob`](cmd-design.md#design-knob), [`design.setting`](cmd-design.md#design-setting), [`design.edit`](cmd-design.md#design-edit), [`design.code`](cmd-design.md#design-code), [`design.path`](cmd-design.md#design-path).

### YOUR BLOCKS

ADD, at the top.

Keep a music effect design as a block of your own: SAVE BLOCK names it. It then heads ADD in every sound design, one box with four knobs wired to the insert knobs inside. A design using a block keeps its own copy, so deleting the block changes nothing already made.

See also: [`design.block.save`](cmd-design.md#design-block-save), [`design.block.add`](cmd-design.md#design-block-add), [`design.block.remove`](cmd-design.md#design-block-remove).

### FORMULA

ADD, then the picked box.

A FORMULA box is the nodes its formula spells. A and B are what is cabled in, K1 to K4 the knobs (0 to 1); + - * / and brackets; LOWPASS(A, HZ, Q), HIGHPASS, ALLPASS, DELAY, LFO, SINE, DRIVE, CLIP, ABS, SMOOTH, FOLLOW, MIX, NOISE(); the rack blocks LADDER, SVF, DIODE, COMB, FOLD, SLEW, QUANT, SH, LPG, FUNC, VCO, DRIFT; in a voice GATE() and VELOCITY(). It compiles to what patching by hand makes.

See also: [`design.formula`](cmd-design.md#design-formula).

### THE RACK

over the patch, at the right.

A sound design drawn a second way. BOARD is every node and cable. RACK is the same patch as modules: a faceplate each, with its knobs, its jacks (outputs on dark plates) and coloured cables. Drag a knob to turn it; click an output jack, then an input, to plug a cable; click a cabled input to pull it. TO SCRIPT writes the patch as the SPL that makes it. In the console, rack reads the cables.

See also: [`design.view`](cmd-design.md#design-view), [`design.script`](cmd-design.md#design-script).

### A BIG RACK

RACK, the bar over a big rack.

A big rack gets a bar: FIND goes to a module by name, minus and plus zoom, FIT shows it whole, 100% its own size, WIDE gives it the page. The wheel scrolls, a drag on the panel moves it, Ctrl or Cmd with the wheel zooms. Point at a cable to light it. A tag at the edge goes to an end off the view. Hold a cable at an edge to scroll. On LO-RES tap an output, then an input.

See also: [`design.rackZoom`](cmd-design.md#design-rackzoom), [`design.rackFit`](cmd-design.md#design-rackfit), [`design.rackFind`](cmd-design.md#design-rackfind), [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu), [`design.rackWide`](cmd-design.md#design-rackwide), [`design.rackTake`](cmd-design.md#design-racktake).

### COLOURWAYS

RACK, the right end of the bar over the rack.

A rack wears its style's colours: the big black cabinet's silver knobs and jacks, the cream cabinet's coloured caps and banana jacks. Its script declares the colourways it may wear, and the pick on the bar chooses one, kept with the rack. Cables keep their colours on every one. On LO-RES the colourway shows over the list of modules, a button each.

See also: [`design.look`](cmd-design.md#design-look), [`design.rackLook`](cmd-design.md#design-racklook).

### HEAR A DESIGN

over the patch, beside RACK and BOARD.

HEAR plays a sound design as it stands, with no track. A voice design plays a note, as a track would. An effect design gets the test buzz. Turn on AS I TURN and the design plays again each time you turn a knob or move a cable. Both buttons show on BOARD and RACK, not on SPL.

See also: [`design.hear`](cmd-design.md#design-hear), [`design.hearOn`](cmd-design.md#design-hearon).

### MODULAR

SOUND, an operator; then RACK, ADD MODULE.

On SOUND, click an operator's kind and choose MODULAR, then a rack. The rack is built as a voice design and the operator plays it LIVE, so you hear each knob and cable as it moves. On DESIGN, in RACK view, ADD MODULE lists oscillators, filters and envelopes. Pick one and it lands at the right of the rack, unpatched. Cable it in to hear it.

See also: [`op.modular`](cmd-op.md#op-modular), [`design.module`](cmd-design.md#design-module).

### AS SPL

In Mix, open the pencil beside an SPL effect. Change a control label. On touch, OK keeps the draft. For shared effects, This insert (This one on touch) saves a separate program. All updates every copy. Each takes one undo step. Revert drops your edits. To rearrange the panel, move the control lines. Moving knob lines changes which sounds the controls affect.

See also: [`design.textDraft`](cmd-design.md#design-textdraft), [`design.text`](cmd-design.md#design-text), [`design.textRevert`](cmd-design.md#design-textrevert).

### TEST AN SPL EFFECT

DESIGN, with an SPL effect open.

Open an SPL effect with the pencil in MIX. TEST swaps the live insert for a separate test signal. LIVE swaps back. The knobs under the preview change the draft before you apply it. On the keyboard strip, LOOP repeats the test sound. SWEEP runs a sine from 40 Hz to 10 kHz and back. Play a key to hold one pitch. With a voice open, HOLD sustains a note while you adjust it.

See also: [`design.listen`](cmd-design.md#design-listen), [`design.preview`](cmd-design.md#design-preview), [`design.signal`](cmd-design.md#design-signal).

### COMPLETE A WORD

Script or SPL.

Type song.bp and press TAB to finish song.bpm. On the small display, tap TAB beside SPACE. Try the first few letters of a knob or a function from a library you use. TAB also indents selected lines. Shift-Tab moves them back. Undo removes a completion in one step.

### COMMAND BROWSER

Design, Script, Commands.

Choose Video, then Cues, then vid.cueAdd. Check bar and watch the line below change. Insert writes it without running it. Use the arrow keys to browse and Escape to leave. The down arrow shrinks the browser. The columns beside the X show all sections. Drag the bottom scrollbar to see more. On the small display choose Open, then Insert command.

### PICTURE COLOURS

Design, Script, Open, Pictures, Munching Squares.

Preview the squares. Change RAINBOW to ICE and preview again. Which edges stand out now? On the Design board, pick colours above the picture. Try SUNSET for warm bands or MONO to judge light and shade. OWN makes colours from the layer seed.

See also: [`design.palette`](cmd-design.md#design-palette).

### SAVE SCENE

Design, Script, Open, Pictures, Rings.

Preview Rings. Pause the picture and raise Density. Where do the bands turn back? Each row in design.pixel adds an operation. Follow X and Y down to DIST, which measures how far a pixel lies from the centre. Choose Save Scene (Save on the small display). Try a different density and save again. Find both takes in Video, Scenes. Run replaces the picture on the selected layer.

See also: [`design.pixel`](cmd-design.md#design-pixel).

### PICTURE PREVIEW

Design, Script, Open, Pictures.

Preview Four corners. Count one beat per edge. Set Bars to 2 and count again. Drag Step to pause, or drag the picture on the small screen. Run keeps the scene. In Motion, choose Script to bring back the controls. Update keeps your changes. If you moved a shape by hand, choose Copy and then Run to keep both scenes.

### SCRIPT ICONS

Script, top right.

Choose the pencil in the Script title bar, then a group and a picture. On a small screen tap OPEN, then Choose script icon. The first lines of the script hold its icon name and optional title, author and listening tip. Open Help and choose Icons to redraw the picture on this device.

### SCRIPT

the tool at the foot of TOOLS.

Select a few hits in Notes and try Drifting rhythm from SPL. Hear the cycle, then make a SUB. The first loop keeps your rhythm. Each variation moves the selected hits. Open the source beside Repeats. On the small display, open MORE then SCRIPT. Tap a line to edit. Use #+= for symbols and LINE for a new line. OK keeps the edit. CANCEL drops it. RUN plays the script.

See also: [`design.source`](cmd-design.md#design-source), [`design.program`](cmd-design.md#design-program).
