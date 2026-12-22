# The studios

<!-- reference -->

THE STUDIOS are cards of tools for making music the way it was made before the keyboard synthesizer: from tape, from test oscillators, and from grains of sound. Each tool is a design you can open, hear, change and put on a track.

Tape music began in the late 1940s, when recorded sound first became a material you could hold. A sound on tape can be played at another speed, backwards, in a loop, or cut out with a razor blade and joined to another. Composers after the Paris school of musique concrete built whole pieces from recordings of bells, trains and voices treated this way.

VARISPEED: a tape played at half speed sounds an octave lower and lasts twice as long, and the two cannot be parted. A recording played from a keyboard at many speeds becomes an instrument. VARISPEED on the cards makes the track a SAMPLE operator that follows the keys, playing the recording chosen on SAMPLE, in one pick.

THE LOOP: a length of tape joined end to end goes round for ever. With the machine recording on the loop as it plays, each round lies under the next and fades by what AGAIN says, and more playback heads along the tape's path give echoes at their distances. TAPE LOOP has four heads on one tape.

BACKWARDS: a tape turned over plays its sounds from the tail to the attack, so a bell swells and stops dead. REVERSE on a clip of the AUDIO track, or on a SAMPLE operator, does it.

THE SPLICE: tape is cut on a block with a blade and joined with sticky tape. A cut straight across clicks, so the blade is held at an angle, and the longer the angle the longer one sound fades into the next. CUT HERE on AUDIO is the blade, SPLICE THE NEXT ON the join, and ANGLE the fade, in milliseconds.

GENERATION LOSS: every copy from tape to tape adds hiss, dulls the top and squashes the loud parts. Layering by copying was the only way to mix many sounds, so a piece's oldest layers sound furthest away. GENERATION LOSS is three copies in a row.

WOW AND FLUTTER: no tape runs at a perfectly even speed. Slow drift is wow, from a reel off centre; fast shake is flutter, from the tape rubbing. Both bend the pitch. WOW AND FLUTTER is a short tape whose head moves.

The oscillator studio came in the 1950s, in radio stations, from test gear nobody had meant for music: sine and square wave generators, noise sources, filters, a ring modulator. A tone was tuned by a dial, recorded, and cut to length. OSCILLATOR BANK is nine such sources, tuned as you like and not to any keyboard, and KEYED lets a track's notes open and close it.

A RING MODULATOR multiplies two signals: out come the sums and differences of their frequencies and neither original, which makes bells from sines. A WOBBULATOR is an oscillator swept by a slower one. OCTAVE FILTERS cut the sound into bands, each with its own level. Space came from a loudspeaker and a microphone in a tiled room (ECHO CHAMBER) or a steel sheet on springs (PLATE).

Granular synthesis came from a physicist's idea of 1947 that any sound can be built from very short grains, and from composers who tried it with hundreds of tape splices before computers did it in the 1970s. GRAIN CLOUD reads four grains at a time from the last seconds of what it hears: SIZE is a grain's length, PITCH its speed, POSITION how far back it reads, and SPRAY spreads the four apart.

GRAINS on the card makes grains a keyboard: the recording chosen on SAMPLE as grains at the pitch of the key. On the operator's card, SIZE is each grain's length, DENSITY how many a second, PLACE where in the recording, SPRAY how far each is thrown by chance, SPRD its pitch thrown, WINDOW its shape.

Every tool is an ordinary MUSIC EFFECT design, written in the blocks THE BLOCKS lists (TAPE and RAMP are the two these tools added). Change one and it is yours. Each card also has pieces: scripts that build a short study from an empty song, which you can read, change and run again.

## Hear a tape loop

To do this:

1. On DESIGN, click MUSIC EFFECT in the tools.
2. Click THE STUDIOS and pick TAPE LOOP.
3. Click USE: the track now plays through the loop.
4. Play the song and turn the insert's AGAIN knob up.

## Play a recording from the keys as grains

To do this:

1. On SAMPLE, pick a sound, such as CHOIR AAH.
2. On DESIGN, MUSIC EFFECT, click THE STUDIOS and pick GRAINS.
3. Play the keys.
   On SOUND, move SIZE, DENSITY and SPRAY.

## Cut a sound up and put it back in another order

To do this:

1. On SAMPLE, pick a sound.
   On AUDIO, click SAMPLE.
2. Drag in from the clip's edge to where you want the cut, and let go.
3. Drag the pieces into a new order, and click REVERSE on one.
4. Set ANGLE, then drag each piece onto the one it should follow.

## Run a study

To do this:

1. On DESIGN, click THE STUDIOS and pick a piece, such as TAPE STUDY.
2. Read the script: each line is a command.
3. Click RUN.
   A new song is built. Play it.

## Mix from one record to the next

To do this:

1. On STUDIOS, click the DJ DECKS tile.
2. LOAD a song on deck A and another on deck B, then PLAY deck A.
3. Click SYNC on deck B, and PLAY it as a bright line on A reaches the middle.
4. Nudge B BACK or AHEAD until the beat lines of the two decks meet.
5. Take the LOW of A down, bring the LOW of B up, and slide the CROSSFADER to B.

## Learn to beatmatch

To do this:

1. On STUDIOS, click the DJ tile.
2. Read the step, then click SHOW ME to watch it done once.
3. Do it yourself: the line under the beats says what is still off.
4. Click NEXT.
   There are eight steps, the last a whole mix.

## Chop a break into drum and bass

To do this:

1. On STUDIOS, click the DRUM AND BASS tile.
   The break plays at 172.
2. Tap slices on the waveform to hear them, then tap cells of the grid to put them back as the two-step.
3. Draw the sub and the reese on their rolls, and turn the reese's DETUNE and CUTOFF.
4. Make two blocks of THE SWITCH half-time, then listen to the whole thing and click NEXT.

## Write a tune

To do this:

1. On STUDIOS, click the MELODY tile.
2. Listen to the chords go round, then tap two to four notes into bar 1.
3. Do what each step asks.
   SHOW ME writes a good answer and puts yours back.
4. Thirteen steps take you to eight bars with two endings, then into minor.

## The parts of the page

### The studios

Place: DESIGN, MUSIC EFFECT, above the list of designs.

The menu lists the cards, each with its tools, its keyboards and its pieces. A TOOL opens as a new design of yours, drawn as boxes and cables. USE puts it on the track as a USER insert with four knobs. A KEYS item makes the track play the recording chosen on SAMPLE from the keys. A SCRIPT opens the piece in SCRIPT. RUN there starts a new song and builds the piece.

Commands: [`design.studioMenu`](cmd-design.md#design-studiomenu), [`design.studio`](cmd-design.md#design-studio), [`design.studioPiece`](cmd-design.md#design-studiopiece), [`studio.keys`](cmd-room.md#studio-keys).

### On a track

Place: LO-RES: MORE, then STUDIOS.

The same cards for a finger. A tool's button puts it straight on the track in front as a USER insert, and its four knobs are then the insert's, on MIX. A keyboard's button makes the track play the recording chosen on SAMPLE from the keys. A piece's button opens its script at THE CONSOLE, where RUN builds it and SHOW reads it out a line at a time.

Commands: [`studio.put`](cmd-room.md#studio-put).

### The razor blade

Place: AUDIO, under the recorder.

SAMPLE puts the sample picked on the AUDIO track as a take. CUT HERE cuts the clip picked where the selection starts, and nothing moves or sounds different until you move a piece; or drag in from a clip's edge and let go where the cut goes. SPLICE THE NEXT ON pulls the next clip up against this one, overlapped by ANGLE, fading one out as the other fades in; or drag one clip onto another.

Commands: [`audio.sample`](cmd-audio.md#audio-sample), [`audio.split`](cmd-audio.md#audio-split), [`audio.join`](cmd-audio.md#audio-join), [`audio.angle`](cmd-audio.md#audio-angle).

### The rooms

Place: STUDIOS, the tiles marked LESSON.

A room is a small studio with a lesson. Its music keeps playing while the lesson says one thing to do and how far you have got. Once it is done the room says GOOD and asks the next. SHOW ME does a step while you watch. SKIP passes a step and BACK goes back. LEAVE, at the header's right end, puts your song back and keeps what you made. FUX keeps its own turns: MY TURN, CHECK and NEXT.

Commands: [`room.open`](cmd-room.md#room-open), [`room.leave`](cmd-room.md#room-leave), [`room.edit`](cmd-room.md#room-edit), [`room.fresh`](cmd-room.md#room-fresh), [`room.counts`](cmd-room.md#room-counts), [`room.copy`](cmd-room.md#room-copy), [`room.lesson`](cmd-room.md#room-lesson), [`room.show`](cmd-room.md#room-show), [`room.try`](cmd-room.md#room-try), [`room.next`](cmd-room.md#room-next), [`room.back`](cmd-room.md#room-back), [`room.step`](cmd-room.md#room-step), [`room.part`](cmd-room.md#room-part), [`room.pick`](cmd-room.md#room-pick), [`room.roll`](cmd-room.md#room-roll), [`room.play`](cmd-room.md#room-play), [`room.genre`](cmd-room.md#room-genre), [`room.example`](cmd-room.md#room-example), [`room.another`](cmd-room.md#room-another), [`go.studios`](cmd-view.md#go-studios), [`room.tab`](cmd-room.md#room-tab), [`room.compare`](cmd-room.md#room-compare), [`room.apply`](cmd-room.md#room-apply), [`room.floppy`](cmd-room.md#room-floppy).

### Loops and tools

Place: STUDIOS, the tiles marked LOOPS and TOOLS.

Each opens on one surface and a few controls, with a song of its own ready to play. ACID and PULSE draw their steps as a grid to click. TAPE, OSCILLATOR and GRAINS draw the tool on the track as a picture with a point to drag. LOSS draws its four loops and their copies. LEAVE goes back with your song. OPEN IN EDITOR keeps the studio's song to work on. START FRESH builds it anew.

Commands: [`studio.open`](cmd-room.md#studio-open), [`studio.leave`](cmd-room.md#studio-leave), [`studio.keep`](cmd-room.md#studio-keep), [`studio.fresh`](cmd-room.md#studio-fresh).

### One thing at a time

Place: STUDIOS, in EAR TRAINING, MIX, CHORDS and FORM.

Some rooms draw one big control and dim the rest. EAR TRAINING plays a sound and asks which it was, and the next plays by itself. MIX gives you one fader, pan or reverb send while the band plays. CHORDS puts a numeral in the next of four places and plays them round. FORM adds a section to the end of your song and plays it in your order. A tap on a chord or a block you placed takes it out.

Commands: [`room.ear.play`](cmd-room.md#room-ear-play), [`room.ear.pick`](cmd-room.md#room-ear-pick), [`room.mix.set`](cmd-room.md#room-mix-set), [`room.chord`](cmd-room.md#room-chord), [`room.chord.clear`](cmd-room.md#room-chord-clear), [`room.chords.play`](cmd-room.md#room-chords-play), [`room.block`](cmd-room.md#room-block), [`room.block.take`](cmd-room.md#room-block-take), [`room.form.play`](cmd-room.md#room-form-play).

### The melody room

Place: STUDIOS, the MELODY tile.

Four chords go round while you write a tune on a grid of the scale's notes, an eighth a cell. A tap puts a note in, a drag along a row a longer one, a tap on a note takes it out. Each bar's chord is lit on its rows. The motif is amber wherever it comes back, and a line shows the tune's shape and its peak. ROLL A MOTIF gives you a start. NEW BED and MINOR change what is under the tune.

Commands: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.step`](cmd-room.md#room-melody-step), [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.clear`](cmd-room.md#room-melody-clear), [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.bed`](cmd-room.md#room-melody-bed), [`room.melody.minor`](cmd-room.md#room-melody-minor).

### The blend's move

Place: DJ, THE BLEND's strip and the mixer's title.

THE BLEND's move is a path through the mixer. WANDER makes a blend over to the other deck: the crossfade across, the bass swapped on the way, the highs after, a bar a step. REC, then a drag of the point, makes the drag the move. Each is played through once when made; PLAY MOVE in the mixer's title plays it again, or stops it.

Commands: [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendGo`](cmd-loop.md#dj-blendgo).

### The tape lesson

Place: STUDIOS, the TAPE lesson tile.

A phrase on a loop of tape, by hand. SPEED is varispeed: half is an octave down. REVERSE, or a reel dragged the other way, runs it backwards. With CUT a click cuts the tape and a piece dragged off is gone. MOVE splices a piece elsewhere. LOOP joins the ends of a stretch. The REC head dragged sets the echo, FEEDBACK how long it lasts. WEAR is an old machine. RECORD lays a pass over the tape.

Commands: [`tape.play`](cmd-loop.md#tape-play), [`tape.speed`](cmd-loop.md#tape-speed), [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.reel`](cmd-loop.md#tape-reel), [`tape.cut`](cmd-loop.md#tape-cut), [`tape.out`](cmd-loop.md#tape-out), [`tape.move`](cmd-loop.md#tape-move), [`tape.loop`](cmd-loop.md#tape-loop), [`tape.gap`](cmd-loop.md#tape-gap), [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.wear`](cmd-loop.md#tape-wear), [`tape.record`](cmd-loop.md#tape-record), [`tape.tool`](cmd-loop.md#tape-tool), [`tape.fresh`](cmd-loop.md#tape-fresh).

### The dj decks

Place: STUDIOS, the DJ DECKS tile, and the DJ lesson.

Two decks and a mixer. LOAD puts any dance genre, or your song, on a deck. CUE marks a place, or goes back to it. PITCH is the record's speed, 8 percent either way; SYNC matches the other deck. BACK and AHEAD nudge the beat. The mixer is a cube: across, the crossfade from A to B; up, whose bass; deep, whose highs. Drag the point to mix. Each deck's EQ and fader are under MORE.

Commands: [`go.dj`](cmd-view.md#go-dj), [`dj.load`](cmd-loop.md#dj-load), [`dj.play`](cmd-loop.md#dj-play), [`dj.cue`](cmd-loop.md#dj-cue), [`dj.seek`](cmd-loop.md#dj-seek), [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.nudge`](cmd-loop.md#dj-nudge), [`dj.sync`](cmd-loop.md#dj-sync), [`dj.eq`](cmd-loop.md#dj-eq), [`dj.fader`](cmd-loop.md#dj-fader), [`dj.xfade`](cmd-loop.md#dj-xfade).

### Drum and bass

Place: STUDIOS, the DRUM AND BASS tile.

A break cut into its hits, eight slices on its waveform. A tap on a slice hears it and chooses it, and a tap on a cell of the grid puts it there. PITCH takes the whole break up or down. Each bass part has a small roll in F minor: press and drag for a long note, tap one to take it out. THE SWITCH is eight blocks of two bars, each ROLL or HALF.

Commands: [`dnb.slice`](cmd-drum.md#dnb-slice), [`dnb.put`](cmd-drum.md#dnb-put), [`dnb.pitch`](cmd-drum.md#dnb-pitch), [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.block`](cmd-drum.md#dnb-block).

### The coach

Place: STUDIOS, the counterpoint lesson rooms.

COACH has three settings. GUIDE draws ghost paths for where the line can go next. HINT speaks up only when the line is in trouble. OFF says nothing. BACKTRACK takes you to the earliest bar that still has a clean way forward. HEAR FIX plays your note beside a clean resolution and leaves your line as it is.

Commands: [`room.coach`](cmd-room.md#room-coach), [`room.backtrack`](cmd-room.md#room-backtrack), [`room.hearFix`](cmd-room.md#room-hearfix).

### Solar

Place: STUDIOS, the SOLAR tile.

PLAY here starts the orbits alone, without the song. The sun is the chord and each planet is a part. NEXT CHORD walks the sun to the next chord in your sequence and plays it. Drag a planet to another orbit to change how high it plays, how busy it is and how far back it sits. COMMIT TO SONG writes the orbits into the song as patterns.

Commands: [`play.run`](cmd-transport.md#play-run), [`play.solarChord`](cmd-transport.md#play-solarchord), [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.solarCommit`](cmd-transport.md#play-solarcommit).

### The stage

Place: STUDIOS, the STAGE tile.

Each track is a player on a stage. Drag a player left or right to pan, forward to be louder and back to be deeper in the hall. Tap a player to step through REST, SPARSE, POCKET and SOLO. A cue button conducts the whole band at once.

Commands: [`play.stagePos`](cmd-transport.md#play-stagepos), [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`play.stageCue`](cmd-transport.md#play-stagecue).

### The sound garden

Place: STUDIOS, the SOUND GARDEN tile.

Pick STONE, REED or FIREFLY and tap the ground to plant a sound. ERASE takes one out. The weather sets the key, scale and tempo of the song. REPLANT clears the garden and grows a new one. CAPTURE LOOP writes the melody you hear into the pattern of the track in front.

Commands: [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenWeather`](cmd-transport.md#play-gardenweather), [`play.gardenClear`](cmd-transport.md#play-gardenclear), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

### The storyboard

Place: STUDIOS, the STORYBOARD tile.

Four panels, each with a chord and a caption. Tap a panel to hear its chord. BRIGHTER, DARKER and TWIST change that chord. EDIT CAPTION writes a lyric or a cue on the panel. WRITE TO SONG puts the four chords and the scene names into your song.

Commands: [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.storyMood`](cmd-transport.md#play-storymood), [`play.storyCaption`](cmd-transport.md#play-storycaption), [`play.storyKeep`](cmd-transport.md#play-storykeep).

### The pocket instrument

Place: STUDIOS, the POCKET tile.

An instrument for one hand, always in the key of the song. HARP, RIBBON and PADS are three ways to play it. The voice buttons load a modelled instrument on the track in front. OCT moves the range down or up an octave.

Commands: [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.pocketOct`](cmd-transport.md#play-pocketoct).

### The harmonic subway

Place: STUDIOS, the SUBWAY tile.

Chords are stations on a map. Tap a station to hear its chord and add it to your route. A line button loads a ready progression. CLEAR ROUTE starts again. COMMIT ROUTE writes the stops into the chord sequence of your song.

Commands: [`play.subwayStop`](cmd-transport.md#play-subwaystop), [`play.subwayLine`](cmd-transport.md#play-subwayline), [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayCommit`](cmd-transport.md#play-subwaycommit).

### Call and response

Place: STUDIOS, the DUET tile.

Play a short phrase on the scale notes. Choose how the reply is made with ECHO, ANSWER, HARMONY or JAZZ. ANSWER ME plays a reply to your phrase. NEW CALL clears the phrase. KEEP DUET writes your call and the answer into the pattern of the track in front.

Commands: [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.duetAnswer`](cmd-transport.md#play-duetanswer), [`play.duetClear`](cmd-transport.md#play-duetclear), [`play.duetKeep`](cmd-transport.md#play-duetkeep).

### Building a studio

Place: STUDIOS, the builder and the SDK page.

SDK COMPONENTS lists every part a studio can be made of. LLM SPEC copies a one page description of the SDK to paste into a language model. VALIDATE SDK checks the studio you are building and says how to mend what is wrong. COPY LINK copies an address that opens this studio. FLOPPY PNG saves the studio as a picture you can drop back in.

Commands: [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec), [`sdk.validate`](cmd-mangle.md#sdk-validate), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl), [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy).

### The studio builder

Place: STUDIOS, the STUDIO BUILDER button.

Build a studio of your own by placing parts. TEMPLATE starts from a ready layout. ADD WIDGET puts a part in and REMOVE takes the chosen one out. UNDO and REDO step through your changes. MODE switches between the layout, the code beside a live preview, and the studio running alone. SAVE AND RUN keeps it on your shelf and opens it. LEAVE goes back to STUDIOS.

Commands: [`sdk.builder`](cmd-mangle.md#sdk-builder), [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close), [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template), [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo), [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save).

### The code of a studio

Place: the STUDIO BUILDER, in CODE mode.

A studio is an SPL script. APPLY SPL runs the script in the editor as the preview. AUTO-FIX mends names the SDK does not know. PASTE SPL takes a script from the clipboard and runs it. VIEW SPL opens the script in the SPL editor. The slots A, B and C hold three versions to switch between while the music plays.

Commands: [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot).

### Describe a studio

Place: the STUDIO BUILDER, the describe drawer.

Write what you want and a language model writes the studio. LLM SETUP is where you give it a model of your own, a key or one running on this computer. The setting stays in this browser. GENERATE makes a new studio from your words and REFINE changes the one you have. LLM PROMPT copies the whole request so you can paste it into any model yourself.

Commands: [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt).

### The jam room

Place: STUDIOS, the BANDSTAND and jam tiles.

Play with other people. START JAM opens or joins a room and LEAVE JAM leaves it. SET NAME is the name the others see. SYNC SONG sends your song to everyone in the room. SYNC PLAY starts or stops playback for all of you. P2P INVITE makes a code for someone far away, and PASTE INVITE takes theirs.

Commands: [`jam.join`](cmd-transport.md#jam-join), [`jam.leave`](cmd-transport.md#jam-leave), [`jam.sync`](cmd-transport.md#jam-sync), [`jam.syncPlay`](cmd-transport.md#jam-syncplay), [`jam.name`](cmd-transport.md#jam-name), [`jam.offer`](cmd-transport.md#jam-offer), [`jam.accept`](cmd-transport.md#jam-accept).
