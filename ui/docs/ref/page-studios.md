# The studios

<!-- reference -->

STUDIOS is a shelf of small programs, each made for one kind of work: to play, to learn, to make loops, or to treat sound. A studio has a song of its own, and your song returns when you leave.

Each tile opens one studio, and its label says what kind it is. PLAY studios are surfaces to improvise on. LESSON studios teach one skill in steps. LOOPS and TOOLS open on one instrument or effect with a few controls. The tile STELLATE 88 DAW returns to the full machine.

While a studio is open, it takes the whole page. LEAVE closes it and brings your song back, and the studio keeps what you made for the next time. OPEN IN EDITOR makes the song of the studio your open song, so that you can work on it with every page.

Some studios write into your song when you ask, with a button such as COMMIT TO SONG or USE ON SONG. Undo takes that back.

A studio is a script in SPL. STUDIO BUILDER makes one from parts, without code, and DESIGN has the sound tools of the tape, oscillator and grain studios as designs to change.

## Following a lesson

To learn a skill in steps:

1. Click LESSONS on STUDIOS.
2. Click the tile MELODY.
   The chords play, and the first step shows at the top.
3. Do what the step says.
   The bar under it fills, and the next step follows.
4. Click SHOW ME when a step is not clear.
   The studio does it once.
5. Click LEAVE.
   Your song returns, and the studio keeps your tune.

## Putting storyboard chords in your song

To choose four chords by their mood:

1. Click the tile STORYBOARD.
2. Click a scene to hear its chord.
3. Click BRIGHTER, DARKER or TWIST under it.
   The chord changes.
4. Click WRITE TO SONG.
   The four chords and the names of the scenes go into the song.
5. Click OPEN IN EDITOR to go on with that song.

## Mixing from one song to another

To mix two songs with the decks:

1. Click the tile DJ DECKS.
2. Click LOAD on deck A and choose a song.
3. Click LOAD on deck B and choose another.
4. Click PLAY on deck A.
5. Click SYNC on deck B.
   Its tempo becomes that of deck A.
6. Click PLAY on deck B.
7. Click BACK or AHEAD until the beats of the two lanes agree.
8. Drag the point of the mixer to the right.
   Deck B takes over from deck A.

## Playing a song through a tape loop

To add a loop that repeats and wears:

1. Select the track.
2. Click MUSIC FX on DESIGN.
3. Click STUDIOS.
4. Choose TAPE LOOP.
   The design opens as a rack.
5. Click USE.
   The track now plays through the loop.
6. Turn the knob AGAIN on MIX to have more repeats.

## Cutting a recording and changing its order

To rearrange a sound by its pieces:

1. Select an audio track.
2. Click SAMPLE on AUDIO.
   The chosen sample goes on the track as a clip.
3. Drag over the clip to the place of the cut.
4. Click CUT HERE.
   The clip is now two clips.
5. Drag the pieces to a new order.
6. Click SPLICE THE NEXT ON.
   The next clip joins this one with a short crossfade.

## Capturing a melody from the garden

To make a pattern with the sound garden:

1. Click the tile SOUND GARDEN.
2. Click STONE under GARDEN BRUSH.
3. Click several places on the ground.
   The garden plays each plant in turn.
4. Click DUSK under WEATHER.
   The key, the scale and the tempo change.
5. Click CAPTURE LOOP.
   The melody goes into the pattern of the selected track.

## Building a studio from parts

To make a studio of your own:

1. Click STUDIO BUILDER on STUDIOS.
2. Click a part under WIDGET PALETTE to add it.
3. Drag another part to the edge of a panel.
   The panel divides and holds both.
4. Click a part you do not need.
5. Click REMOVE in INSPECTOR.
6. Click TEST LIVE.
   The studio runs, and its controls work.
7. Click SAVE & RUN.
   It opens, and has a tile on the shelf.

## Playing with another person

To share a jam over the network:

1. Click the tile JAM ROOM.
2. Click NAME to say what the other person sees.
3. Click CREATE P2P INVITE.
   The program makes a code.
4. Send the code to the other person, who clicks PASTE P2P CODE.
5. Click SYNC SONG once you are joined.
   Both have the same song.
6. Click SYNC PLAY.
   The song starts for both.

## The parts of the page

### The shelf

Place: STUDIOS.

One tile for each studio, with its name, its kind and a line about it. ALL, PLAY, LESSONS, LOOPS and TOOLS filter the tiles. STELLATE 88 DAW returns to the full machine, STUDIO BUILDER opens the builder, and BUILD IN SPL opens SCRIPT on DESIGN.

Commands: [`go.studios`](cmd-view.md#go-studios), [`room.tab`](cmd-room.md#room-tab).

### An open studio

Place: The top right of a studio.

LEAVE returns to the shelf with your song, and keeps the studio as it is. OPEN IN EDITOR keeps its song as yours. START FRESH, on LOOPS and TOOLS, builds the studio again from its first pattern. EDIT IN BUILDER opens its layout. THE SONG, in a PLAY studio, has PLAY, BPM, KEY and SCALE.

Commands: [`studio.open`](cmd-room.md#studio-open), [`studio.leave`](cmd-room.md#studio-leave), [`studio.keep`](cmd-room.md#studio-keep), [`studio.fresh`](cmd-room.md#studio-fresh).

### Solar system

Place: The tile SOLAR SYSTEM.

The sun is the chord, and each planet is a track. Click the sun, or NEXT CHORD and PREV CHORD, to change the chord. Drag a planet to another orbit to set its register, how much it plays and its depth. Double-click it to mute it. COMMIT TO SONG writes the orbits as patterns.

Commands: [`play.run`](cmd-transport.md#play-run), [`play.solarChord`](cmd-transport.md#play-solarchord), [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.solarCommit`](cmd-transport.md#play-solarcommit).

### The bandstand

Place: The tile THE BANDSTAND.

Each track is a player on a stage. Drag a player to the side for its pan, and to the front or back for its level and its reverb. Click a player to go through REST, SPARSE, POCKET and SOLO. The cues POCKET, BREAK, SWELL, SOLO and FILL change the whole band.

Commands: [`play.stagePos`](cmd-transport.md#play-stagepos), [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`play.stageCue`](cmd-transport.md#play-stagecue).

### Sound garden

Place: The tile SOUND GARDEN.

Choose STONE, REED or FIREFLY, and click the ground to plant a sound. A higher place is a higher pitch. ERASE removes a plant. WEATHER sets key, scale and tempo: DAWN, RAIN, DUSK or BLOOM. REPLANT GROVE makes a new garden. CAPTURE LOOP writes the melody into the pattern of the selected track.

Commands: [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenWeather`](cmd-transport.md#play-gardenweather), [`play.gardenClear`](cmd-transport.md#play-gardenclear), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

### Storyboard

Place: The tile STORYBOARD.

Four scenes: OPENING, THE RISE, THE TURN and HOME. Click a scene to hear its chord. BRIGHTER, DARKER and TWIST change the chord. EDIT CAPTION changes the text under it. WRITE TO SONG puts the four chords and the names of the scenes into the song.

Commands: [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.storyMood`](cmd-transport.md#play-storymood), [`play.storyCaption`](cmd-transport.md#play-storycaption), [`play.storyKeep`](cmd-transport.md#play-storykeep).

### Pocket play

Place: The tile POCKET PLAY.

A surface for one hand, always in the key of the song. HARP, RIBBON and PADS are three layouts, and the height of the pointer is the expression. PIANO, MARIMBA, GUITAR, STRINGS, BRASS and FLUTE load a voice on the selected track. OCT- and OCT+ move the range. REC LOOP records.

Commands: [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.pocketOct`](cmd-transport.md#play-pocketoct).

### Jam room

Place: The tile JAM ROOM.

Several people play one session. START JAM opens a room for the tabs of this browser. CREATE P2P INVITE makes a code for a person elsewhere, and PASTE P2P CODE takes theirs. NAME is what the others see. In a room, SYNC SONG sends your song, SYNC PLAY starts or stops everybody, and LEAVE JAM leaves.

Commands: [`jam.join`](cmd-transport.md#jam-join), [`jam.leave`](cmd-transport.md#jam-leave), [`jam.sync`](cmd-transport.md#jam-sync), [`jam.syncPlay`](cmd-transport.md#jam-syncplay), [`jam.name`](cmd-transport.md#jam-name), [`jam.offer`](cmd-transport.md#jam-offer), [`jam.accept`](cmd-transport.md#jam-accept).

### Harmonic subway

Place: The tile HARMONIC SUBWAY.

Chords are stations on a map. Click a station to hear its chord and add it to the route. GOLD POP, BLUE JAZZ, CORAL FILM and GREEN LIFT load a progression. CLEAR ROUTE empties the route. COMMIT ROUTE writes it as the chords of the song.

Commands: [`play.subwayStop`](cmd-transport.md#play-subwaystop), [`play.subwayLine`](cmd-transport.md#play-subwayline), [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayCommit`](cmd-transport.md#play-subwaycommit).

### Call & response

Place: The tile CALL & RESPONSE.

Play a phrase on the eight notes of the scale, and ANSWER ME plays a reply. ECHO repeats the phrase, ANSWER completes it, HARMONY adds a line to it, and JAZZ varies it. NEW CALL empties the phrase. KEEP DUET IN SONG writes both into the pattern of the selected track.

Commands: [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.duetAnswer`](cmd-transport.md#play-duetanswer), [`play.duetClear`](cmd-transport.md#play-duetclear), [`play.duetKeep`](cmd-transport.md#play-duetkeep).

### A lesson

Place: The tiles marked LESSON.

The top says which step this is, what to do and how much is done. The music plays on. SHOW ME does the step while you watch. SKIP goes to the next step. USE ON SONG, where there is one, copies the sound to your track. MAKE YOUR OWN opens the script, and FLOPPY saves the studio as a picture.

Commands: [`room.open`](cmd-room.md#room-open), [`room.leave`](cmd-room.md#room-leave), [`room.edit`](cmd-room.md#room-edit), [`room.fresh`](cmd-room.md#room-fresh), [`room.counts`](cmd-room.md#room-counts), [`room.copy`](cmd-room.md#room-copy), [`room.lesson`](cmd-room.md#room-lesson), [`room.show`](cmd-room.md#room-show), [`room.try`](cmd-room.md#room-try), [`room.next`](cmd-room.md#room-next), [`room.back`](cmd-room.md#room-back), [`room.step`](cmd-room.md#room-step), [`room.part`](cmd-room.md#room-part), [`room.pick`](cmd-room.md#room-pick), [`room.roll`](cmd-room.md#room-roll), [`room.play`](cmd-room.md#room-play), [`room.genre`](cmd-room.md#room-genre), [`room.example`](cmd-room.md#room-example), [`room.another`](cmd-room.md#room-another), [`room.compare`](cmd-room.md#room-compare), [`room.apply`](cmd-room.md#room-apply), [`room.floppy`](cmd-room.md#room-floppy).

### Ear training, mix, chords and form

Place: Four of the lessons.

EAR TRAINING plays a sound and takes your answer, and PLAY IT repeats it. MIX gives one fader, pan or send at a time. CHORDS puts chords in four places and plays them. FORM adds sections such as VERSE and CHORUS to the end of a song. Click a placed chord or section to remove it.

Commands: [`room.ear.play`](cmd-room.md#room-ear-play), [`room.ear.pick`](cmd-room.md#room-ear-pick), [`room.mix.set`](cmd-room.md#room-mix-set), [`room.chord`](cmd-room.md#room-chord), [`room.chord.clear`](cmd-room.md#room-chord-clear), [`room.chords.play`](cmd-room.md#room-chords-play), [`room.block`](cmd-room.md#room-block), [`room.block.take`](cmd-room.md#room-block-take), [`room.form.play`](cmd-room.md#room-form-play).

### Melody

Place: The tile MELODY.

A tune on a grid of the notes of the scale, over four chords. A cell is an eighth note. Click for a note, drag along a row for a longer one, and click a note to remove it. Lit rows are the notes of the chord. ROLL A MOTIF writes a start, SHORTER and LONGER change a note, and CLEAR empties the grid.

Commands: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.step`](cmd-room.md#room-melody-step), [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.clear`](cmd-room.md#room-melody-clear), [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.bed`](cmd-room.md#room-melody-bed), [`room.melody.minor`](cmd-room.md#room-melody-minor).

### Tape

Place: The tile TAPE, a lesson.

A phrase on a loop of tape. SPEED changes pitch and time together, and half speed is an octave lower. REVERSE, or a drag of a reel, turns the direction. Cut the tape with a click, and drag a piece away or to another place. The distance of the record head is the echo, FEEDBACK its length, and WEAR the ageing.

Commands: [`tape.play`](cmd-loop.md#tape-play), [`tape.speed`](cmd-loop.md#tape-speed), [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.reel`](cmd-loop.md#tape-reel), [`tape.cut`](cmd-loop.md#tape-cut), [`tape.out`](cmd-loop.md#tape-out), [`tape.move`](cmd-loop.md#tape-move), [`tape.loop`](cmd-loop.md#tape-loop), [`tape.gap`](cmd-loop.md#tape-gap), [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.wear`](cmd-loop.md#tape-wear), [`tape.record`](cmd-loop.md#tape-record), [`tape.tool`](cmd-loop.md#tape-tool), [`tape.fresh`](cmd-loop.md#tape-fresh).

### Drum and bass

Place: The tile DRUM AND BASS.

A break in eight slices, A to H, at 172 beats per minute. Click a slice to hear and choose it, and click a cell of the grid to place it. PITCH moves the whole break. The bass parts have grids in F minor: drag for a long note, click a note to remove it. THE SWITCH sets eight blocks to ROLL or HALF.

Commands: [`dnb.slice`](cmd-drum.md#dnb-slice), [`dnb.put`](cmd-drum.md#dnb-put), [`dnb.pitch`](cmd-drum.md#dnb-pitch), [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.block`](cmd-drum.md#dnb-block).

### Fux

Place: The tile FUX, a lesson.

Two-voice counterpoint, one note against one. The coach button has GUIDE, which draws where the line can go, HINT, which speaks only at a fault, and OFF. BACKTRACK returns to the earliest bar with a correct way on. HEAR FIX plays your note and a correct one, and does not change your line.

Commands: [`room.coach`](cmd-room.md#room-coach), [`room.backtrack`](cmd-room.md#room-backtrack), [`room.hearFix`](cmd-room.md#room-hearfix).

### Dj decks

Place: The tiles DJ DECKS and DJ.

Two decks. LOAD puts a song of a genre, or your song, on a deck. PLAY starts it, and CUE marks a place while stopped and returns to it. SYNC takes the tempo of the other deck. BACK and AHEAD move the beat a little. PITCH changes speed and pitch by up to 8%. The two lanes at the top show the beats.

Commands: [`go.dj`](cmd-view.md#go-dj), [`dj.load`](cmd-loop.md#dj-load), [`dj.play`](cmd-loop.md#dj-play), [`dj.cue`](cmd-loop.md#dj-cue), [`dj.seek`](cmd-loop.md#dj-seek), [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.nudge`](cmd-loop.md#dj-nudge), [`dj.sync`](cmd-loop.md#dj-sync).

### The mixer of the decks

Place: DJ DECKS, the middle.

A cube with a point. To the right is CROSSFADE, from deck A to deck B. Up is BASS, and the depth is HIGHS: each gives its band to one deck or the other. MORE shows HI, MID, LOW and the fader of each deck, and the crossfader.

Commands: [`dj.eq`](cmd-loop.md#dj-eq), [`dj.fader`](cmd-loop.md#dj-fader), [`dj.xfade`](cmd-loop.md#dj-xfade).

### A recorded move

Place: DJ DECKS, the title of the mixer.

WANDER makes a move to the other deck: first the crossfade, then the bass, then the highs, one bar for each step. REC records the next drag of the point as the move. RETRACE makes the last drag the move. PLAY MOVE plays it again, or stops it.

Commands: [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendGo`](cmd-loop.md#dj-blendgo).

### Studio tools on design

Place: DESIGN, MUSIC FX, the button STUDIOS.

A menu of the sound tools of the studios, as designs. THE TAPE STUDIO has loops, wow and flutter, and speed. THE OSCILLATOR STUDIO has oscillators, a ring modulator, filters, echo and plate. THE GRANULAR OSCILLATOR has grains. GRAIN KEYS plays the sample of SAMPLE from the keys. A study opens as a script.

Commands: [`design.studioMenu`](cmd-design.md#design-studiomenu), [`design.studio`](cmd-design.md#design-studio), [`design.studioPiece`](cmd-design.md#design-studiopiece), [`studio.keys`](cmd-room.md#studio-keys).

### Studio tools on the small screen

Place: LO-RES: MORE, then STUDIOS.

The same tools on cards. A tool goes straight into a slot of the selected track, with its four knobs on MIX. A keyboard makes the track play the chosen sample. A piece opens its script at the console.

Commands: [`studio.put`](cmd-room.md#studio-put).

### Cutting and splicing

Place: AUDIO, under the recorder.

SAMPLE puts the chosen sample on the audio track as a take. CUT HERE divides the selected clip where the selection starts. SPLICE THE NEXT ON moves the next clip against this one, with a crossfade. ANGLE is the length of the crossfade, 20 ms by default. You can also drag one clip onto another.

Commands: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.split`](cmd-audio.md#audio-split), [`audio.join`](cmd-audio.md#audio-join), [`audio.angle`](cmd-audio.md#audio-angle).

### Studio builder

Place: The button STUDIO BUILDER.

WIDGET PALETTE lists parts under COMP, CHIP, PLAY and JAM. Click a part, or drag it to the edge of a panel to divide the panel. INSPECTOR has the settings of the chosen part, with PANEL, + TAB, REMOVE and TEMPLATE. TEST LIVE runs the studio, and SAVE & RUN puts it on the shelf. Undo is under MORE.

Commands: [`sdk.builder`](cmd-mangle.md#sdk-builder), [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close), [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template), [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo), [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save).

### The code of a studio

Place: STUDIO BUILDER, CODE+LIVE.

The script beside a preview of the studio. APPLY runs the text. FIX corrects names that the program does not know. PASTE takes a script from the clipboard, and VIEW SPL opens the script on DESIGN. A, B and C hold three versions, and you can change between them while the music plays.

Commands: [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot).

### Describing a studio

Place: STUDIO BUILDER, CODE+LIVE, the top.

Type what you want, and a language model writes the script. NEW makes a studio and REFINE changes the open one. LLM sets the address and the key of the model, which stay in this browser. PROMPT copies the whole request, to use with a model elsewhere.

Commands: [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt).

### Sharing a studio

Place: STUDIO BUILDER, under MORE.

COPY LINK copies an address that opens the studio. FLOPPY PNG saves it as a picture that opens it when dropped on the program. VALIDATE SDK checks the script and says how to correct it. SDK COMPONENTS lists the parts, and LLM SPEC copies their description for a language model.

Commands: [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec), [`sdk.validate`](cmd-mangle.md#sdk-validate), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl), [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy).

## Related topics

- [Studios and rooms](../studios.md)
- [Counterpoint](../counterpoint.md)
- [Ageing and loss](../aging.md)
- [The effects rack](../effects-rack.md)
- [Writing a library](../libraries.md)
