# The ARRANGE page

<!-- reference -->

ARRANGE is the page where the loops of a song become a whole piece. It shows the song from left to right as a row of sections, with a row for each track. Each cell says which pattern a track plays in a section.

A scene is a choice of one pattern for each track, or a rest. A section is one appearance of a scene in the song, with a length in bars. The same scene can appear several times, and a change to it is heard each time.

The page has three views. ARRANGE is the timeline. PERFORM is for playing the song live, with bars to move and pads to press. FORM is a map of the scenes with the song as a path through it.

In ARRANGE the rows from the top are the bars, the scenes, the transitions, the chords and the tracks. AUTO adds the lanes of the automation under them.

The notes belong to the patterns and not to the sections. Two cells with the same pattern name play the same notes. COPY NOTES in the menu of a cell makes a separate copy.

## Making a song from a loop

To turn patterns that play together into sections:

1. Choose the patterns you want to hear together, and mute the tracks that rest.
2. Click ADD SECTION.
   A section of four bars with those patterns appears.
3. Click COPY SCENE.
   The new section plays the same patterns.
4. Click a cell in it and choose REST, or another pattern.
5. Click the first bar in the ruler to hear both sections.

## Repeating a section with a change

To bring a section back and vary it:

1. Click the heading of the section, then REPEAT.
   An amber line joins the two.
2. Click UNLINK while the second is chosen.
   It now has a scene of its own.
3. Change one of its cells.
   The first section does not change.

## Changing the notes in one section

To give the last chorus another ending:

1. Click the cell of the melody in the last chorus.
2. Choose COPY NOTES.
   The section gets its own pattern with the same notes.
3. Choose EDIT NOTES from the same menu.
   NOTES opens on the copy.
4. Change the last notes.
   The other choruses keep the first pattern.

## Dropping the kick for a breakdown

To make one drum rest in a section:

1. Click the cell of the DRUMS track in the section.
2. Click the kick under PADS.
   It is grey and does not play in this scene.
3. Click it again to bring it back.

## Adding a transition

To lead one section into the next:

1. Click the heading of the section before the change.
2. Choose BUILD under TRANSITION.
   A block appears at the end of the section.
3. Drag the left edge of the block to make it longer.
4. Click a bar before it in the ruler to hear it.
   NONE removes it.

## Drawing automation

To make a filter open over a long section:

1. Click MORE, then AUTO.
   The space for the lanes opens under the tracks.
2. Select the track and click + FILTER.
3. Click in the lane where the rise starts, low down, and where it ends, high up.
4. Alt-click the first point to change the curve between them.

## Recording automation

To write a move by hand:

1. Show the lanes with AUTO and turn on REC.
2. Press PLAY and move a control, such as CUT on SOUND.
   A lane for that setting appears.
3. Turn REC off.
   The lane plays the move each time.
4. Drag its points to tidy it.

## Performing with moves

To change the sound live and keep the result:

1. Click PERFORM, then TONE.
2. Press PLAY, then RECORD in the panel.
3. Drag the CUTOFF bar of a track.
   The filter moves, and the move is written into the pattern.
4. Click RECORD again to stop writing.
   The square stops a move that still runs.

## Playing a transition by hand

To trigger a transition while the song plays:

1. Click PERFORM and set LEN to 1 BAR.
2. Choose LATCH and press the pad STUTTER.
   It waits and plays in the last bar of the scene.
3. Choose HOLD and press the pad.
   It now runs while you press it.

## Playing scenes in any order

To find the form of a song by playing it:

1. Click PERFORM and turn on REC on the strip of the map.
2. Press PLAY and click a scene on the map.
   It starts at the next bar.
3. Click other scenes, each when you want the change.
4. Click REC again.
   The scenes you played are now the sections of the song.

## The parts of the page

### The header

Place: the top of the page.

ADD SECTION puts the patterns that play now into a new section of four bars after the chosen one. COPY SCENE adds a new scene with the same patterns, ready to change. REPEAT adds the same scene again. UNLINK gives one repeat a scene of its own. + TRACK adds a track.

Commands: [`arrange.view`](cmd-arrange.md#arrange-view), [`section.add`](cmd-arrange.md#section-add), [`section.ghost`](cmd-arrange.md#section-ghost), [`section.copy`](cmd-arrange.md#section-copy), [`section.unlink`](cmd-arrange.md#section-unlink).

### More in the header

Place: MORE, at the right end of the header.

AUTO shows the automation lanes. REMOVE THE SECTION takes the chosen section out of the song. ZOOM makes the bars wider or narrower. FOLLOW keeps the playing bar in view. DUPLICATE TRACK and REMOVE TRACK act on the selected track.

Commands: [`section.remove`](cmd-arrange.md#section-remove), [`arrange.zoom`](cmd-arrange.md#arrange-zoom), [`arrange.follow`](cmd-arrange.md#arrange-follow).

### Bar

Place: the ruler under the header.

The field at the left is the length of the chosen section in bars. The ruler has a number every four bars. Click it to play the song from that bar. While the song plays, the jump happens at the next bar. To scroll, turn the wheel sideways or hold Shift and turn it.

Commands: [`arrange.locate`](cmd-arrange.md#arrange-locate), [`arrange.scroll`](cmd-arrange.md#arrange-scroll).

### Scenes

Place: the row under the ruler.

Click a heading to open its menu: PLAY FROM HERE, RENAME SCENE and the transitions. Drag a heading to move the section, or its right edge to change its length. Right-click for more, such as ANOTHER COLOUR and DELETE A SCENE. An amber line joins the sections that share a scene.

Commands: [`section.select`](cmd-arrange.md#section-select), [`section.move`](cmd-arrange.md#section-move), [`section.bars`](cmd-arrange.md#section-bars), [`section.launch`](cmd-arrange.md#section-launch), [`scene.rename`](cmd-arrange.md#scene-rename), [`scene.color`](cmd-arrange.md#scene-color), [`scene.delete`](cmd-arrange.md#scene-delete).

### The scene buttons

Place: the left of the scene row.

SCENES lists every scene, with those that are not in the song, and plays the one you choose from the next bar. The menu beside it adds a scene to the end of the song. ADD stores the patterns and mutes that play now as a new scene.

Commands: [`scene.launch`](cmd-arrange.md#scene-launch), [`section.append`](cmd-arrange.md#section-append), [`scene.capture`](cmd-arrange.md#scene-capture).

### Transitions

Place: the row under the scenes.

A transition changes the last bars of a section to lead into the next, such as BUILD, ECHO OUT, BRAKE or BREATH. Click the block in the row to choose one of the 24, or NONE. Drag it to move it, and pull either edge to set its length by beats. TRANSITIONS, at the left, suggests one for each section that has none.

Commands: [`section.transition`](cmd-arrange.md#section-transition), [`section.txLen`](cmd-arrange.md#section-txlen), [`section.autoTx`](cmd-arrange.md#section-autotx).

### Chords

Place: the row under the transitions.

The chords of each section, as wide as their beats. Click one to edit it in a strip under the row: DEGREE, QUALITY, INV, BASS, BEATS, and the chords that often come NEXT. The menu at the left chooses which sequence the chosen section plays.

### The tracks

Place: the rows that fill the page.

A row a track and a cell for each section, with the name of its pattern. The buttons at the left mute and solo the track. Click a cell for its menu: NEW NOTES, COPY NOTES, EDIT NOTES, REST and the patterns of the track. A choice changes the scene, so every repeat follows. Option-click to change this section alone.

Commands: [`cell.set`](cmd-pattern.md#cell-set), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.copyNotes`](cmd-pattern.md#cell-copynotes).

### Pads and sounds in a cell

Place: the lower part of the menu of a cell.

On a DRUMS track, PADS lists the drums of the pattern. A click makes one rest in this scene. On a track with more than one sound, SOUND FOR THIS SECTION chooses the sound to use from here on, and NO CHANGE keeps the last one.

Commands: [`cell.pad`](cmd-pattern.md#cell-pad), [`section.pc`](cmd-arrange.md#section-pc).

### Picture

Place: under the tracks, in a song with video.

A stripe for each picture channel shows its clips along the same bars. A sloping line marks a wipe. Click a stripe to open the picture timeline at that bar. ARRANGE, at the left of the scene names there, returns to this page.

Commands: [`arrange.picture`](cmd-arrange.md#arrange-picture).

### Automation lanes

Place: AUTO, under MORE: the lanes under the tracks.

A lane holds the value of one setting over the whole song. + FILTER adds the first, for the cutoff of the selected track, and + LANE others. Click the lane to add a point, drag a point to move it, and double-click to delete it. Alt-click changes the curve after it: LINEAR, EXP, LOG, SMOOTH or STEP.

Commands: [`auto.show`](cmd-automation.md#auto-show), [`auto.add`](cmd-automation.md#auto-add), [`auto.point`](cmd-automation.md#auto-point), [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.curve`](cmd-automation.md#auto-curve).

### A lane's buttons

Place: the head of an automation lane.

ON switches the lane on or off. RISE, DROP and SWELL write a whole shape across the song, and FLAT clears it. The command auto.mode sets how the lane acts. OVERRIDE replaces the setting and OFFSET adds to it. The bin removes the lane.

Commands: [`auto.remove`](cmd-automation.md#auto-remove), [`auto.toggle`](cmd-automation.md#auto-toggle), [`auto.mode`](cmd-automation.md#auto-mode), [`auto.preset`](cmd-automation.md#auto-preset), [`auto.clear`](cmd-automation.md#auto-clear).

### Recording a move

Place: REC, at the head of the automation lanes.

While REC is on and the song plays, a control you move is written to a lane of its own. A lane is made if there is none. Turn REC off to stop.

Commands: [`auto.rec`](cmd-automation.md#auto-rec).

### The form

Place: FORM, the third view.

Each scene is a point on a map: PARTS PLAYING across, NOTES A BAR up and PITCH in depth. The sections are a path through them. Click a scene to add a section. Drag a place of the path onto another scene to change it, and double-click it to remove it. WANDER writes a new form of eight sections, and REC takes the scenes you click.

Commands: [`section.scene`](cmd-arrange.md#section-scene), [`form.wander`](cmd-arrange.md#form-wander).

### The perform rows

Place: PERFORM: the rows.

Each row has the track, mute, solo, its pattern, its pads, and a bar for each control. A new pattern starts at the next bar. TONE shows CUTOFF, RESO, DRIVE, ENV and DECAY. MIX shows level, pan and sends, EQ the tone, and ALL everything. Drag a bar to move it. Shift-drag moves it at once. Right-click to clear or stop it.

Commands: [`perform.set`](cmd-transport.md#perform-set), [`pattern.queue`](cmd-pattern.md#pattern-queue), [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.expand`](cmd-transport.md#perform-expand), [`perform.slide`](cmd-transport.md#perform-slide), [`perform.clearLane`](cmd-transport.md#perform-clearlane), [`perform.clearTrack`](cmd-transport.md#perform-cleartrack).

### The moves

Place: PERFORM: the top of the right panel.

RECORD writes your moves into the playing pattern as lanes. The square stops every move. ONCE, LOOP and PING-PONG set how a move repeats. The next field is the time a change takes, from JUMP to 8 B (bars). LATCH keeps the value when you let go, and HOLD returns it. OUT and RET A, B and C are the output and the effect returns.

Commands: [`perform.record`](cmd-transport.md#perform-record), [`perform.stop`](cmd-transport.md#perform-stop), [`perform.play`](cmd-transport.md#perform-play), [`perform.smooth`](cmd-transport.md#perform-smooth), [`perform.hold`](cmd-transport.md#perform-hold), [`perform.master`](cmd-transport.md#perform-master).

### Transition

Place: PERFORM: the right panel, below the moves.

24 pads, one for each transition. LEN is its length, 1/4 to 8 BARS. With LATCH, a pad waits and plays at the end of the scene. With HOLD, it runs while you press it. ON is the whole mix (MASTER) or one track. MIX blends it with the plain sound, 0 to 100.

Commands: [`remix.pad`](cmd-arrange.md#remix-pad), [`remix.len`](cmd-arrange.md#remix-len), [`remix.hold`](cmd-arrange.md#remix-hold), [`remix.target`](cmd-arrange.md#remix-target), [`remix.mix`](cmd-arrange.md#remix-mix).

### The slices

Place: PERFORM: under the transition pads.

These set the transitions that cut the bar into pieces. SLICE is the size of a piece: SHRINK, or 1/4 to 1/32. EDIT is the order of the pieces, such as RANDOM, HALF REVERSE or CHOP, and the bar beside it sets how much. SEED is the number of a random order, and the dice takes another.

Commands: [`remix.slice`](cmd-arrange.md#remix-slice), [`remix.edit`](cmd-arrange.md#remix-edit), [`remix.amount`](cmd-arrange.md#remix-amount), [`remix.seed`](cmd-arrange.md#remix-seed), [`remix.dice`](cmd-arrange.md#remix-dice).

### The map

Place: PERFORM: under the rows.

The scenes as points on the map of FORM. Click one to go there at the next bar. REC notes the scenes you go to and the bars between them. A second click on REC makes them the sections of the song, in one undo step.

Commands: [`form.go`](cmd-arrange.md#form-go), [`form.take`](cmd-arrange.md#form-take).

## Related topics

- [The timeline](../timeline.md)
- [Automation](../automation.md)
- [Pictures that hear the music](../pictures.md)
- [Playing live](../live.md)
- [Notes and the note editor](../notes.md)
- [Chords and voices](../chords.md)
- [Section transitions](ref-transitions.md)
- [The NOTES page](page-notes.md)
- [Song and file commands](cmd-song.md)
- [Arrangement commands](cmd-arrange.md)
- [Automation commands](cmd-automation.md)
