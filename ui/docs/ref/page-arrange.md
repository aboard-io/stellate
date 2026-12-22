# The ARRANGE page

<!-- reference -->

Write a pattern in NOTES. It holds one track's notes. In ARRANGE, read down a column to see a scene. Each track plays one pattern or rests. Read across a row to follow one instrument through the song.,Try one change. In a new song, choose EDIT NOTES below the first section. Draw two notes and press Play. Go back to ARRANGE and choose VARIATION below the grid. Move the last note in the copy. The opening stays the same. The other tracks still share their patterns. Listen for the change as the second section begins.,A section puts a scene in the song for a number of bars. A short pattern loops to fill those bars. Try a 12-step pattern at the usual four steps per beat. Set BARS to 3 and count four complete turns. Set it to 4 and listen for the extra four steps after the fifth turn. An outline marks another appearance of the same scene.,ARRANGE has three views, chosen at the top. ARRANGE shows the song along the bars. PERFORM shows each track as a row of bars you move by hand while the song plays, and records those moves if you ask it to. FORM shows the whole song as one path through its scenes.,On the large display, SONG ORDER lists each section and its starting bar. Choose a row to bring it into view, then use EARLIER or LATER to move it. PLAY FROM HERE starts at the selected section. Switch to PERFORM for live transition pads, recording and master levels.,Point at a pattern to see how often it plays. The white line breaks where the pattern starts over. On touch, open SECTION for loop counts below the track names. FIT LOOPS extends the section until all parts finish together. If the count looks surprising, open a pattern menu to check for drums and lanes with their own lengths.

## Make a middle and bring the opening back

To do this:

1. Start with two tracks you like together. Choose ADD SECTION in ARRANGE.
2. Choose COPY SCENE. In the copy, click a filled cell and choose REST. Leave the other track playing.
3. Click ADD beside SCENES and pick the opening scene by name. This puts it at the end.
4. Play from the opening. When the missing part returns, does it feel early or late? Drag the middle section's right edge and listen again.

## Save a part for the return

To do this:

1. Select a section with two tracks playing. Choose REPEAT.
2. Select the first of the pair. The amber lines show where the scene plays.
3. Choose UNLINK. Set one track to REST in the first section. Play from there and listen for its entrance in the second.
4. Undo twice. The sections share their pattern choices again.

## Give the return a different ending

To do this:

1. Click a melody in the last section. Choose COPY NOTES.
2. In NOTES, move just the last note. The opening keeps its original ending.
3. Go back to ARRANGE and play from the opening. Which ending feels more settled?

## Borrow a melody from another scene

To do this:

1. Read the pattern name in the melody's row.
2. Click the destination cell in the same row. Choose that name to share the melody.
3. For a variation, click the cell again and choose COPY NOTES. Edit the new pattern in NOTES.

## Drop the kick for a breakdown

To do this:

1. Click the drum track's cell under the breakdown section.
2. Under PADS, click the kick: it is greyed and sits out there.

## Record a filter sweep

To do this:

1. Choose PERFORM at the top right, and TONE.
2. Press PLAY, then RECORD in the panel.
3. Drag the track's CUTOFF bar as the song plays.
4. Turn RECORD off. The move now plays with the pattern.

## Play a transition

To do this:

1. In PERFORM, while the song plays, set LEN and ON in the TRANSITION panel: 2 BARS for the last two bars of the scene.
2. Click a pad, STUTTER for one: it waits, then plays the scene's last two bars, and the next scene starts clean.
3. Choose HOLD to have pads run at once, only while you hold them.

## Areas and controls

### PICTURE

Under the instruments in a song with video.

Each stripe follows a picture channel. A sloping line marks a wipe. Click the stripe where you want to see the picture. Timeline opens on the same bars with the instruments above the channels. Click ARRANGE at the left of the scene names to return.

See also: [`arrange.picture`](cmd-arrange.md#arrange-picture).

### THE HEADER

the top of the page.

ADD SECTION puts the current patterns after the selected section for four bars. Muted tracks rest. REPEAT uses the same scene again. COPY SCENE makes a new scene with the same patterns. Amber lines mark sections that share a scene. UNLINK gives any one of them its own pattern choices. Notes stay shared until you choose COPY NOTES. Set the length in bars or drag the right edge.

See also: [`arrange.view`](cmd-arrange.md#arrange-view), [`section.add`](cmd-arrange.md#section-add), [`section.ghost`](cmd-arrange.md#section-ghost), [`section.copy`](cmd-arrange.md#section-copy), [`section.unlink`](cmd-arrange.md#section-unlink), [`section.remove`](cmd-arrange.md#section-remove), [`arrange.zoom`](cmd-arrange.md#arrange-zoom), [`arrange.follow`](cmd-arrange.md#arrange-follow).

### BAR

the ruler under the header.

The bars, numbered every four. Click a number to play the song from that bar (while it plays, from the next bar). Left and right on a wheel or trackpad, or shift and the wheel, scroll the song anywhere along it.

See also: [`arrange.locate`](cmd-arrange.md#arrange-locate), [`arrange.scroll`](cmd-arrange.md#arrange-scroll).

### SCENES

the row under the ruler.

Click a heading to choose a transition, play from there or rename the scene. HEAR ENDING plays across the join. Double-click to rename. Drag the heading to move a section or its right edge to resize it. Right-click for scene options. On touch, tap the scene name and choose EDIT SECTION to change patterns. In PERFORM, a click launches the scene immediately.

See also: [`section.select`](cmd-arrange.md#section-select), [`section.move`](cmd-arrange.md#section-move), [`section.bars`](cmd-arrange.md#section-bars), [`section.launch`](cmd-arrange.md#section-launch), [`scene.rename`](cmd-arrange.md#scene-rename), [`scene.color`](cmd-arrange.md#scene-color), [`scene.delete`](cmd-arrange.md#scene-delete), [`scene.launch`](cmd-arrange.md#scene-launch).

### TRANSITIONS

the row under the scenes, over the chords (ARRANGE view).

Click a scene heading and choose BREATH. Click the heading again and choose EDIT SPL. Change PICKUP to REST, then alternate SONG and DRAFT. Hear how the extra beat of silence changes the next entrance. RUN keeps the edit. Undo puts the pickup back. NONE removes a move. The TRANSITIONS button suggests moves for sections that have none.

See also: [`section.transition`](cmd-arrange.md#section-transition), [`section.txLen`](cmd-arrange.md#section-txlen), [`section.autoTx`](cmd-arrange.md#section-autotx).

### THE FORM

FORM, the third view.

FORM maps the scenes by PARTS, NOTES A BAR and PITCH. The sections in order are a path through them. Click a scene to add a section; drag a place onto another scene; double-click a place to take it out. Drag along the RIBBON to move a section. WANDER walks a new form; REC takes the scenes you click. STOP leaves the point where the song stopped; STOP again goes back to section 1.

See also: [`section.scene`](cmd-arrange.md#section-scene), [`form.wander`](cmd-arrange.md#form-wander).

### THE MAP

PERFORM, under the rows.

Under the PERFORM rows, the same map of scenes. Tap a scene to go there. REC on its strip records the scenes you go to, in order, with the bars between them; REC again makes the take the song's form, its sections, in one undo step.

See also: [`form.go`](cmd-arrange.md#form-go), [`form.take`](cmd-arrange.md#form-take).

### CHORDS

the row under the scenes (ARRANGE view).

Each section's chords, as blocks as long as their beats. Click one to edit it in a strip that opens under the row; option-click to choose which chord sequence the scene plays. The CHORDS chapter tells the rest.

### THE TRACKS

the rows filling the page.

Point at a cell. Amber lines mark other uses of its notes. EDIT NOTES changes them everywhere. COPY NOTES makes a private copy for this section. NEW NOTES starts empty. REST silences the part. To switch patterns for one appearance of a scene, Option-click the cell or turn on ALONE on touch. Choose a drum or lane under EDIT LOOP LENGTH to change its timing in Notes.

See also: [`cell.set`](cmd-pattern.md#cell-set), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.copyNotes`](cmd-pattern.md#cell-copynotes), [`cell.pad`](cmd-pattern.md#cell-pad), [`section.pc`](cmd-arrange.md#section-pc).

### THE PERFORM ROWS

the rows, in the PERFORM view.

Each row: the track's header, its pattern (a new one starts at the next bar) and a bar for each control. Drag a bar to move it; shift-drag jumps at once; right-click to clear its lane or stop it. The arrow at a header's right opens every control of the track. In ALL, the bar under the rows scrolls the controls.

See also: [`pattern.queue`](cmd-pattern.md#pattern-queue), [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.expand`](cmd-transport.md#perform-expand), [`perform.slide`](cmd-transport.md#perform-slide), [`perform.clearLane`](cmd-transport.md#perform-clearlane), [`perform.clearTrack`](cmd-transport.md#perform-cleartrack).

### THE MOVES

the top of the right panel in PERFORM.

RECORD writes your moves into the playing pattern as lanes (option-drag does the opposite, for one move), and the square stops every move. ONCE, LOOP and PING-PONG say how a move plays; JUMP to 8 BARS, how long it takes to get there. LATCH keeps a move where you let go; HOLD puts it back. Under them: OUT and the three effect returns.

See also: [`perform.record`](cmd-transport.md#perform-record), [`perform.stop`](cmd-transport.md#perform-stop), [`perform.play`](cmd-transport.md#perform-play), [`perform.smooth`](cmd-transport.md#perform-smooth), [`perform.hold`](cmd-transport.md#perform-hold), [`perform.master`](cmd-transport.md#perform-master).

### TRANSITION

the right panel in PERFORM, below the moves.

Set LEN to one bar and press BREATH. Listen for two beats of music, a gap, then a pickup into the next scene. Try BRAKE for a tape stop and a beat of silence. LATCH waits for the last bars. HOLD repeats the move while you press. ON picks the whole mix or one track. MIX blends it with the original.

See also: [`remix.pad`](cmd-arrange.md#remix-pad), [`remix.len`](cmd-arrange.md#remix-len), [`remix.hold`](cmd-arrange.md#remix-hold), [`remix.target`](cmd-arrange.md#remix-target), [`remix.mix`](cmd-arrange.md#remix-mix), [`remix.slice`](cmd-arrange.md#remix-slice), [`remix.edit`](cmd-arrange.md#remix-edit), [`remix.amount`](cmd-arrange.md#remix-amount).

### AUTOMATION LANES

ARRANGE, the AUTO button, under the timeline.

AUTO shows lanes that run the length of the song. + AUTO LANE adds one for a setting on the track in front. Click a lane to add a point and drag a point to move it. CURVE SHAPE changes how the line travels between two points. CURVE PRESET draws a whole shape such as RISE or SWELL. MODE picks whether the lane replaces the setting or adds to it. FLATTEN clears a lane.

See also: [`auto.show`](cmd-automation.md#auto-show), [`auto.add`](cmd-automation.md#auto-add), [`auto.remove`](cmd-automation.md#auto-remove), [`auto.toggle`](cmd-automation.md#auto-toggle), [`auto.mode`](cmd-automation.md#auto-mode), [`auto.point`](cmd-automation.md#auto-point), [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.curve`](cmd-automation.md#auto-curve).

### RECORDING A MOVE

ARRANGE, REC AUTO beside the AUTO button.

Turn on REC AUTO and press play. Sweep any knob or XY pad. The move is written on a lane for that setting, and a lane is made if there was none. Turn REC AUTO off when you are done, then tidy the points by hand.

See also: [`auto.rec`](cmd-automation.md#auto-rec).
