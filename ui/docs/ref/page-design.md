# The DESIGN page

<!-- reference -->

DESIGN is the page for making parts of the program itself: effects, mangles, pictures, wipes, voices and scripts. A design is a drawing of boxes and cables, a rack of modules, or a script in SPL. It belongs to the song.

The buttons at the top choose what you make. GENRE has a chapter of its own. VIDEO FX makes pictures and picture effects, MUSIC FX inserts, MANGLER mangles, WIPE transitions, VOICE waves and live voices, and SCRIPT anything that SPL can do.

The designs of the song are listed on the left, the design you work on is in the middle, and its settings are on the right. Every tool starts with a page of factory designs. To open one makes a copy, so you can change it without harm.

In a drawing, each box is a node, with inputs on its left and outputs on its right. A cable carries a value from an output to an input. Amber cables carry sound, and blue ones carry control values. The signal runs from the node IN to the node OUT.

Each design has a cost in cycles, shown beside its name. The cycles of all the effects in a song share one budget. If a design does not compile, the track plays without it until you correct it.

USE puts the design into the song. An effect goes in a slot of the selected track, a mangle in the pattern, a voice in the selected operator and a picture on a layer. Several tracks can use one design, each with settings of its own.

## Putting a factory effect on a track

To use and change an effect that comes with the program:

1. Select the track.
2. Click MUSIC FX at the top of DESIGN.
   A page of effects opens.
3. Click FILTER.
   A copy opens, with its text in the middle and its controls on the right.
4. Click EFFECT.
   The keyboard plays the test sound through the effect.
5. Drag Cutoff on the right.
   The curve and the sound change.
6. Click USE.
   The effect takes a slot of the track.

## Connecting two nodes

To change the way of the signal in a patch:

1. Open TAPE DELAY under NEW on MUSIC FX.
   The rack opens.
2. Click BOARD.
   The nodes show as boxes.
3. Click ADD.
4. Choose LFO.
   A new box appears.
5. Drag from the output of the box to the input of another.
   A cable joins them.
6. Click HEAR.
   The test sound plays through the patch.
7. Click the input to remove the cable.

## Making a tremolo from a script

To change an effect as text and put it on a track:

1. Click SCRIPT at the top of DESIGN.
2. Click OPEN.
3. Choose Tremolo.
   The script opens, with a preview on the right.
4. Click EFFECT.
   The test sound swells once in each beat.
5. Drag Depth to 100%.
   The sound falls to silence between the swells.
6. Click ADD TO.
   The effect goes on the selected track.

## Making an organ for an operator

To print a wave from a voice design:

1. Select a track that is not a drum track.
2. Click SCRIPT at the top of DESIGN.
3. Choose Drawbar organ under OPEN.
   The wave and its harmonics show on the right.
4. Drag Upper to the right.
   More harmonics appear.
5. Click HEAR.
   A note plays with the new wave.
6. Click A beside OPERATOR.
7. Click USE ON.
   The organ replaces operator A of the track.

## Building a sound in a rack

To give an operator a modular synthesizer:

1. Open SOUND.
2. Click the picture of the kind of an operator.
   The list of kinds opens.
3. Click MODULAR.
4. Choose a rack.
   It opens on DESIGN with LIVE on.
5. Play a key.
   The rack sounds.
6. Drag the knob CUTOFF.
   The sound changes as you turn it.
7. Click ADD MODULE to add another module.

## Previewing a picture and keeping it

To make a scene for the video from a script:

1. Click SCRIPT at the top of DESIGN.
2. Click OPEN.
3. Choose RINGS under PICTURES.
4. Click PREVIEW.
   The rings play on the right.
5. Drag Density.
   The bands move closer.
6. Click SAVE SCENE.
   The picture is kept under SCENES on VID.

## Changing a mangle

To make a mangle that adds octaves by chance:

1. Open the pattern to change.
2. Click MANGLER at the top of DESIGN.
3. Click OCTAVE.
   The design opens, with a preview of the notes on the right.
4. Click SPL.
5. Change the number after CHANCE to 80.
6. Click APPLY.
   The preview shows more notes an octave up.
7. Click USE.
   The mangle is added to the pattern.

## Writing a command into a script

To find a command without its name:

1. Click SCRIPT at the top of DESIGN.
2. Click a topic under COMMANDS.
   The browser opens.
3. Click a section, such as CUES.
4. Click a command.
   The line under the columns says what it does.
5. Click INSERT.
   The command is in the script, with its arguments.
6. Click RUN.
   The song changes, and Undo takes it back.

## The parts of the page

### Tools and designs

Place: The top of the page, and the list on the left.

NEW starts an empty design, or one from a short list. FACTORY opens a copy of a design that comes with the program. USE puts the design into the song. RENAME and DELETE are two icons, or items under MORE. After DELETE the slots that used the design play dry. The list on the left shows the cost of each design.

Commands: [`design.tool`](cmd-design.md#design-tool), [`design.prog`](cmd-design.md#design-prog), [`design.newMenu`](cmd-design.md#design-newmenu), [`design.new`](cmd-design.md#design-new), [`design.openMenu`](cmd-design.md#design-openmenu), [`design.open`](cmd-design.md#design-open), [`design.rename`](cmd-design.md#design-rename), [`design.remove`](cmd-design.md#design-remove), [`design.use`](cmd-design.md#design-use), [`go.design`](cmd-view.md#go-design).

### Rack, board and spl

Place: Over the design, on the right.

BOARD shows every node as a box. RACK shows a sound design as modules with knobs, sockets and coloured cables, and is the default for one. SPL shows the design as text. A change in one view is a change in all. TO SCRIPT opens the text on SCRIPT.

Commands: [`design.view`](cmd-design.md#design-view), [`design.script`](cmd-design.md#design-script).

### The patch

Place: The middle of the page, on BOARD.

Drag a box by its title to move it. Click an output and then an input to connect them, or drag from one to the other. Click an input that has a cable to remove the cable. ADD lists the nodes. The trash button removes the selected node. The command design.dsp makes a whole patch from lists.

Commands: [`design.addMenu`](cmd-design.md#design-addmenu), [`design.add`](cmd-design.md#design-add), [`design.select`](cmd-design.md#design-select), [`design.move`](cmd-design.md#design-move), [`design.removeNode`](cmd-design.md#design-removenode), [`design.wire`](cmd-design.md#design-wire), [`design.unwire`](cmd-design.md#design-unwire), [`design.dsp`](cmd-design.md#design-dsp).

### The rack

Place: The middle of the page, on RACK.

Drag a knob to turn it. Drag from an output, on a dark plate, to an input to connect them. Click a connected input to remove its cable, or drag the plug to another place. Point at a cable to light it. ADD MODULE lists oscillators, filters, envelopes and other modules. A new module is not connected.

Commands: [`design.module`](cmd-design.md#design-module), [`design.rackTake`](cmd-design.md#design-racktake).

### A big rack

Place: The bar over the rack.

FIND goes to a module by its name. Minus and plus change the size, FIT shows the whole rack, and 100% returns to full size. WIDE gives the rack the width of the page. The wheel scrolls. Ctrl or Cmd with the wheel changes the size. Drag the panel to move the rack.

Commands: [`design.rackZoom`](cmd-design.md#design-rackzoom), [`design.rackFit`](cmd-design.md#design-rackfit), [`design.rackFind`](cmd-design.md#design-rackfind), [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu), [`design.rackWide`](cmd-design.md#design-rackwide).

### Colourways

Place: The right end of the bar over some racks.

Chooses the colours of the panels, knobs and sockets. The script of the rack names those it can have, and a rack without any has no list. The choice stays with the design and changes nothing in the sound. A script declares one with design.look.

Commands: [`design.look`](cmd-design.md#design-look), [`design.rackLook`](cmd-design.md#design-racklook).

### Hear

Place: Over the design, on RACK and BOARD.

HEAR plays the design alone. A voice plays a note, and an effect plays a test sound through it. The button beside it, with TURN in its name, plays the design again each time you turn a knob or move a cable. It is off by default.

Commands: [`design.hear`](cmd-design.md#design-hear), [`design.hearOn`](cmd-design.md#design-hearon).

### The node and the knobs

Place: The right of the page.

Shows the settings of the selected node, each with its range on a bar. Double-click the value to type one. With MORE and no node selected, the panel lists the four knobs of the design. Click a knob to rename it. A design with a panel of its own shows those controls instead.

Commands: [`design.param`](cmd-design.md#design-param), [`design.knob`](cmd-design.md#design-knob), [`design.setting`](cmd-design.md#design-setting), [`design.edit`](cmd-design.md#design-edit).

### The microcode

Place: The right of the page, under MORE.

Lists the instructions that the design becomes, with the number of steps and cycles. HIDE folds it away. In an effect written in SPL, each instruction has the number of its line. PATH, over such an effect, draws the way of the sound. Click a box in it to find its line.

Commands: [`design.code`](cmd-design.md#design-code), [`design.path`](cmd-design.md#design-path).

### Your blocks

Place: ADD, on MUSIC FX.

SAVE BLOCK keeps a whole effect as one node, under a name you type. The block then comes first in the ADD list of every sound design, with four knobs. A design keeps a copy of the block, so to delete the block later does not change it.

Commands: [`design.block.save`](cmd-design.md#design-block-save), [`design.block.add`](cmd-design.md#design-block-add), [`design.block.remove`](cmd-design.md#design-block-remove).

### Formula

Place: ADD, then EXPR.

A node that calculates what you type. A and B are its inputs, and K1 to K4 the knobs, 0 to 1. It reads the signs of arithmetic, brackets, and functions such as LOWPASS(A, HZ, Q), DELAY, LFO, SINE, DRIVE, CLIP, FOLLOW, LADDER and SVF. In a voice, GATE() and VELOCITY() read the note.

Commands: [`design.formula`](cmd-design.md#design-formula).

### As spl

Place: The middle of the page, on SPL.

APPLY makes the design from the text, and REVERT returns to the design as it was. Until APPLY the text is a draft and the song does not change. When several slots use one effect, a choice of This insert or All says which of them to change. Lines that start with control name the knobs.

Commands: [`design.textDraft`](cmd-design.md#design-textdraft), [`design.text`](cmd-design.md#design-text), [`design.textRevert`](cmd-design.md#design-textrevert).

### Test an spl effect

Place: The right of the page, on an effect in SPL.

Shows the test sound before and after the effect. BUZZ plays a steady sound, or a short HIT. DRY and EFFECT compare the two. With the effect in use on a track, TEST exchanges the track for the test sound, and LIVE returns. At the keyboard, LOOP repeats the sound, and SWEEP runs a sine from 40 Hz to 10 kHz.

Commands: [`design.listen`](cmd-design.md#design-listen), [`design.preview`](cmd-design.md#design-preview), [`design.signal`](cmd-design.md#design-signal).

### Picture colours

Place: Over the preview, on VIDEO FX.

Chooses the palette of the picture, such as RAINBOW, ICE, SUNSET or MONO. OWN makes the colours from the seed of the layer. The preview shows the picture in motion. On WIPE the preview is a map: the dark parts change first.

Commands: [`design.palette`](cmd-design.md#design-palette).

### Modular

Place: SOUND, the kind of an operator.

MODULAR gives an operator a rack for its sound. The rack opens as a design under VOICE, and LIVE is on, so the track plays the rack itself and each knob is heard at once. With LIVE off, the operator plays waves printed from the design. NOTE, ARP and PHRASE play the track for a test.

Commands: [`op.modular`](cmd-op.md#op-modular).

### Script

Place: The last button at the top.

A page for text in SPL, with the commands on the left and the result on the right. RUN runs the script, as one step of undo. OPEN lists the scripts that come with the program, in folders. EXAMPLE writes a short one. The field finds a word. A rhythm made with SPL on NOTES keeps its source here.

Commands: [`design.source`](cmd-design.md#design-source), [`design.program`](cmd-design.md#design-program).

### Commands

Place: The left of SCRIPT.

Fifteen topics hold every command. Click a topic to open the browser, with its sections, commands and arguments in columns. The line under them shows the command as text and says what it does. INSERT writes it into the script and does not run it. The arrow keys move, and Escape closes.

### Completing a word

Place: SCRIPT and SPL.

Type the start of a command, a knob or a function, and press Tab to finish the word. Tab indents selected lines, and Shift-Tab moves them back. One step of undo removes a completion. On the small screen, a TAB key stands beside SPACE.

### Voice preview

Place: The right of SCRIPT, for a script from VOICES.

Shows one period of the wave, with a bar for each harmonic. HEAR plays it, and the bars under it change the settings. The arrow restores those of the script. OPERATOR chooses A to D. USE ON replaces that operator of the selected track.

### Effect preview

Place: The right of SCRIPT, for a script from EFFECTS.

Shows the test sound before and after the effect, with lines on the beats. DRY and EFFECT play the two. The picture and the bars change the settings. ADD TO saves the effect under MUSIC FX and puts it on the selected track. Undo takes back both.

### Picture preview

Place: The right of SCRIPT, for a script from PICTURES.

PREVIEW plays the picture without a change to the song, and PAUSE stops it. TO LAYER chooses the layer that RUN writes to. The bars change the settings. The line under the picture shows how much of the budget it uses.

### Save scene

Place: The right of SCRIPT, during a picture preview.

Keeps the picture, with its settings, under SCENES on VID. It does not place the picture in the song. Save it again with other settings for a second scene. The command design.pixel makes the picture from a list of nodes.

Commands: [`design.pixel`](cmd-design.md#design-pixel).

### Script controls

Place: The text of a script.

A line with design.control describes one knob of the panel: its number, its label, its group, its range, its unit and its tip. The order of the lines is the order on the panel. A script without such lines shows its knobs by number.

Commands: [`design.control`](cmd-design.md#design-control).

### Script icons

Place: The pencil at the top of SCRIPT.

Chooses a picture for the script. The name of the icon goes into the first lines of the text, with the title and the author. The icon then shows in the lists of scripts.

## Related topics

- [The effects rack](../effects-rack.md)
- [Modular racks](../racks.md)
- [SPL, a tour](../spl.md)
- [Picture programs](../spl-pictures.md)
- [The mangle block](../spl-mangles.md)
