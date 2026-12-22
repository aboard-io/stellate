# The VID page

<!-- reference -->

The VID page makes the moving picture that plays with a song. The picture has four layers, and each layer shows a generator, a painting, an animation, a 3D scene or a film. Clips on a timeline say which picture each layer shows at each bar.

Use VID to add titles, backdrops, films and animation to a song, and to time them to its bars. The picture is part of the song, so it is saved with it. It is drawn live, at 320 by 200 or 384 by 216 pixels.

A scene is a saved picture. A clip is one appearance of a scene: it starts at a bar on one layer. The same scene can have many clips, and a change to the scene changes all of them. A change made with MANGLE belongs to one clip only.

Layer 1 lies on top and layer 4 is at the bottom. The opacity and the blend of a layer say how it combines with the layers below it. A layer without clips shows its own generator for the whole song.

The page has three views. STAGE has the timeline of clips. CREATE has the settings of one layer. OUTPUT has the size, the look and the export. Some buttons and tips call STAGE the Sequence. MORE opens the other views, and SCENES opens the editors PAINT, MOTION and 3D.

The picture has a budget: the video chip has a fixed number of cycles for a frame. When a frame costs more, the frame rate falls. The sound is not affected.

## Putting a picture in a section

To draw a picture and put it at a bar of the song:

1. Stop playback.
2. Choose NEW PAINT under SCENES.
   The PAINT editor opens with an empty picture.
3. Draw on the canvas.
4. Click TRY IN SEQUENCE.
   STAGE opens with a preview of the picture.
5. Click the row of a layer at the bar where the picture starts.
   A white frame shows how long it lasts.
6. Turn on IN MIX.
   The other layers appear with the picture.
7. Click PLACE SCENE.
   A clip appears on the layer.

## Putting a title over a moving picture

To show words above another picture:

1. Choose NEW TITLE under SCENES.
   The SCRIPT tool of DESIGN opens with a preview of the title.
2. Type the words in the field under the preview.
   A slash starts line two.
3. Choose a FONT and a LOOK.
4. Click SAVE.
   The title is added to SCENES.
5. Click IN VIDEO.
   STAGE opens with the title ready to place.
6. Set LAYER to 1 and BAR to the bar where the title starts.
7. Click PLACE SCENE.
   The title covers the layers below, except where it is empty.

## Adding a ready-made backdrop

To put a moving backdrop behind the other layers:

1. Stop playback.
2. Choose NEW BACKDROP under SCENES.
   A preview of THE NEWS opens.
3. Choose a backdrop under TRY ANOTHER.
   The preview changes to it.
4. Set LAYER to 4 and BAR to 1.
5. Click PLACE SCENE.
   The backdrop is saved in SCENES and starts at bar 1.

## Dissolving from one scene to the next

To change from one clip to another over some beats:

1. Place two scenes one after the other on the same layer.
   An amber tab stands above the place where they meet.
2. Drag the amber tab to the right.
   The first picture dissolves into the second over the beats shown.
3. Choose WIPE in the list of the clip panel to use a shape in place of the dissolve.
4. Click CHOOSE WIPE.
   The WIPES view opens.
5. Click a wipe.
   It runs once on the picture.

## Changing one clip and not its scene

To give one appearance of a scene its own movement:

1. Stop playback.
2. Click the clip in STAGE.
   Its settings open beside the picture.
3. Choose a change under MANGLE, such as BACKSPIN.
   A trial of the change loops on the picture.
4. Click BEFORE.
   The clip plays without the change, and the button reads AFTER.
5. Set the controls of the trial.
6. Click APPLY.
   The other clips of the scene stay as they were.

## Making a layer follow a track

To make a picture appear with the notes of a track:

1. Choose MIX under MORE.
2. Click the strip of the layer.
3. Choose the track in NOTES on that strip.
4. Turn on ENVELOPE on the card below.
   The layer is dark until the track plays a note.
5. Click EDIT.
   CREATE opens for the layer.
6. Drag the handles of the envelope.
   The picture fades in and out at the new speed.

## Playing a film on a layer

To show a film from the library:

1. Choose LIBRARY under MORE.
2. Click a film.
   It plays in its tile, and its name and note appear below.
3. Choose a clip slot in the first list under the fields.
4. Click PUT IN.
   The film is copied to the slot.
5. Click CREATE.
6. Click the number of a layer.
7. Set TYPE to CLIP.
8. Choose the slot in the list below the presets.
   The film plays on the layer.

## Changing words from bar to bar

To show a different line of text at each bar you choose:

1. Set TYPE to WORDS for a layer in CREATE.
2. Choose CUES under MORE.
3. Click WORDS.
   A words cue appears, the first at bar 1.
4. Set LAYER to the layer of type WORDS.
5. Set BAR to the bar where the line starts.
6. Type the line in the field of the row.
   A slash starts line two.
7. Click WORDS for the next line.
   Its cue stands four bars later, and each line stays until the next one.

## Making a shape move

To move a shape across the picture:

1. Choose NEW MOTION under SCENES.
   The MOTION editor opens.
2. Click BOX.
   A box appears in the middle of the stage, with a key at the start.
3. Drag the box to the place where it starts.
4. Click a later time on the timeline.
   The cursor moves there.
5. Drag the box to where it ends.
   A second key appears at the cursor.
6. Click TRY IN SEQUENCE.
   The box moves between the two places.

## Making a film of the song

To save the song and its picture as a film file:

1. Click OUTPUT.
2. Choose the singing track in SINGER, if the film shows words.
3. Turn on KARAOKE.
   The words show in the picture during playback.
4. Click RENDER KARAOKE.
   A bar shows how far the film is, and the file is saved at the end.

## The parts of the page

### The views

Place: the header of the page.

STAGE, CREATE and OUTPUT open the three main views. A view from MORE or an editor from SCENES adds a fourth tab while it is open. SCENES lists new pictures and saved ones. MORE holds MIX, CUES, WIPES, CLIPS, LIBRARY and BROADCAST PLAYLIST. FULL SCREEN, or the F key, shows the picture alone. A click or Escape returns.

Commands: [`vid.view`](cmd-video.md#vid-view), [`vid.scenes`](cmd-video.md#vid-scenes), [`vid.more`](cmd-video.md#vid-more), [`vid.full`](cmd-video.md#vid-full), [`vid.fullOff`](cmd-video.md#vid-fulloff).

### The picture

Place: the left of every view.

Shows all four layers mixed. In most views a meter under it, CHIP LOAD, gives the cost of a frame as a percentage of the budget and the frame rate. Green segments are within the budget. Above 100% the frame rate falls. The meter is read only.

### The ruler

Place: STAGE, the top of the timeline.

Drag the ruler to see the picture at any bar. SMEAR and STUTTER wait for playback. BAR plays the song from the bar shown, and the cross beside it returns to live video. The sections of the song stand under the ruler. MUSIC adds the notes of every track, to line up cuts with them. ZOOM shows 8, 16, 32 or 64 bars, or FIT for the whole song.

Commands: [`vid.scrub`](cmd-video.md#vid-scrub), [`vid.showMusic`](cmd-video.md#vid-showmusic), [`vid.timeMenu`](cmd-video.md#vid-timemenu), [`vid.timeZoom`](cmd-video.md#vid-timezoom).

### The layers

Place: STAGE, the four rows.

The number selects the layer. The eye hides or shows it and keeps its opacity. The name of the scene opens its editor. Click a clip to select it, and drag inside it to preview. Drag a dotted end to trim by whole bars. An empty part of a row is a gap, where the layer shows nothing.

Commands: [`vid.visible`](cmd-video.md#vid-visible), [`vid.sel`](cmd-video.md#vid-sel).

### The layer bar

Place: STAGE, under the rows.

SOLO shows only the layers that have it on. OPACITY is 0 to 100%, and 100% is the default. CACHE PREVIEW draws up to four seconds from the ruler and loops them silently at full speed, for a picture that is too costly to play live. STOP LOOP returns to the ruler. Stop playback first.

Commands: [`vid.solo`](cmd-video.md#vid-solo), [`vid.fader`](cmd-video.md#vid-fader), [`vid.previewLoop`](cmd-video.md#vid-previewloop).

### The clip panel

Place: STAGE, the right of the picture.

SCENE AT BAR places a scene on the selected layer, and CHANGE SCENE replaces the scene of a clip. WORDS adds a words cue: the first at bar 1, each later one four bars on. WIPE OUT AT and WIPE IN AT add a wipe at the bar shown. In an empty gap the panel offers NEW PAINT, NEW MOTION and NEW 3D, or up to six saved scenes to try.

### Clip start and length

Place: STAGE, the clip panel, with a clip selected.

BAR is the first bar, 1 to 1000. LEN is the length in bars, up to the next cut or wipe. OPEN lets the clip run on. The magnifier zooms the ruler to the clip. LAYER moves the clip to layer 1 to 4. The list beside it says how the clip starts. PLAY FROM plays from one bar before the clip, and DELETE removes the clip and keeps the scene.

Commands: [`vid.clipLength`](cmd-video.md#vid-cliplength).

### Cut, dissolve and wipe

Place: STAGE, the clip panel and the amber tab.

When two clips meet, the list gives CUT, DISSOLVE or WIPE. BEATS is the length of the change, 1 to 64, with 4 as the default. The amber tab above the meeting point sets it too: drag right to dissolve, and back to the cut for none. CHOOSE WIPE opens the sheet of wipes. SOFT, EDGE and REVERSE are described under WIPES.

Commands: [`vid.join`](cmd-video.md#vid-join), [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

### Edit scene and linked clips

Place: STAGE, the clip panel.

EDIT SCENE opens the picture in its editor, and a change there shows in every clip of the scene. The button with a count, such as 2 LINKED, lists the clips and goes to the one you choose. White lines mark them on the timeline. MAKE INDEPENDENT gives this clip its own copy of the scene. The name field renames the scene.

Commands: [`vid.independent`](cmd-video.md#vid-independent), [`vid.findClip`](cmd-video.md#vid-findclip), [`vid.generatorName`](cmd-video.md#vid-generatorname).

### Mangle

Place: STAGE, the clip panel.

Changes one clip and leaves its scene alone. The menu has speed and direction, loops, picture changes and changes on each pass. With playback stopped a choice opens a trial: BEFORE and AFTER compare, APPLY keeps it and CANCEL drops it. During playback a choice applies at once. BYPASS shows the plain scene, RESTORE brings the change back, and ADJUST opens every setting.

Commands: [`vid.mangle`](cmd-video.md#vid-mangle).

### The mangle settings

Place: STAGE, a trial or ADJUST.

SPEED % is 25 to 400. MODE bypasses the change. 16THS is the loop in sixteenths, 0 for the whole scene, and SKIP starts later in it. STEP moves each pass on, or back below 0. PLAY is the direction, and TURN or TRAVEL makes passes bounce. END can freeze. FLIP mirrors, and SWAP or SIDES does so on alternate passes. ZOOM % is 100 to 400. HUE/BEAT, 0 to 64, turns the colours.

### Save variation

Place: STAGE, the clip panel, on a mangled clip.

Saves the clip with its MANGLE settings as a new scene. The name of the scene gets the word MIX. New clips of that scene start with the same settings, and RESET CLIP under MANGLE returns a clip to them.

Commands: [`vid.saveVariation`](cmd-video.md#vid-savevariation).

### The scene preview

Place: STAGE, after you choose a scene from SCENES.

LAYER, 1 to 4, and BAR, 1 to 1000, say where the scene goes. You can also click the timeline. A white frame shows how long the clip lasts, and a red frame a place where it cannot start. IN MIX shows the scene with the other layers. PLACE SCENE makes the clip. COPY TO LAYER makes the scene the layer's default.

Commands: [`vid.previewMix`](cmd-video.md#vid-previewmix), [`vid.place`](cmd-video.md#vid-place), [`vid.layer`](cmd-video.md#vid-layer).

### New title and new backdrop

Place: SCENES.

NEW TITLE opens a title in the SCRIPT tool of DESIGN. Type the words there. A slash starts line two. FONT, LOOK, MOTION, SIZE, TYPE, COLOUR, PLACE and ENTRANCE set the lettering. SAVE keeps the title in SCENES. NEW BACKDROP previews 13 ready-made moving pictures. TRY ANOTHER lists them, and EDIT IN SPL opens one as a script.

Commands: [`vid.title`](cmd-video.md#vid-title), [`vid.backdrop`](cmd-video.md#vid-backdrop).

### Chip pictures

Place: SCENES.

Lists small programs in SPL that draw a picture, such as PETALS and SPIRAL. A choice opens in the SCRIPT tool with its controls beside it. SAVE SCENE keeps the picture in SCENES. RUN puts it on the selected layer. IN VIDEO returns to STAGE with the saved scene ready to place.

### The layer and its type

Place: CREATE, the top of the panel.

The numbers 1 to 4 choose the layer. GEN, PAINT, MOTION and 3D go to the generator or to an editor. TYPE is what the layer draws: BARS, PLASMA, CYCLE, TUNNEL, STARS, NOISE, CUBE, WORDS, CLIP, GRID, SWOOP, GLOBE, FLARE, LASER or USER. SET SCENE makes a saved scene the default of the layer, or saves these settings as a scene.

Commands: [`vid.gen`](cmd-video.md#vid-gen), [`vid.capture`](cmd-video.md#vid-capture).

### Presets and settings

Place: CREATE, under TYPE.

Each type has presets as buttons, and the dice sets new values at random. The sliders and lists below are the settings of the type, up to eight. At 0 most settings read OWN: the generator then uses its own value, or follows the note. Point at a setting to read what it does.

Commands: [`vid.preset`](cmd-video.md#vid-preset), [`vid.random`](cmd-video.md#vid-random), [`vid.knob`](cmd-video.md#vid-knob), [`vid.source`](cmd-video.md#vid-source).

### Seed, speed and move

Place: CREATE, under the settings, and MIX.

SEED, 1 to 9999, picks another set of colours and shapes. SPEED is 0 to 255. At 64, the default, the generator runs at its own speed, and at 0 it stands still. A film or painting has LOOP in place of SEED: its length in beats. MOVE opens the place, size and turn of the layer in MOTION.

Commands: [`vid.seed`](cmd-video.md#vid-seed), [`vid.speed`](cmd-video.md#vid-speed).

### The envelope

Place: CREATE, under SEED.

ENVELOPE makes the layer appear with each note of the track in NOTES. Drag the handles of the curve, or open MORE in the panel for numbers. A, D and R are 0 to 120 frames, with 2, 6 and 12 as defaults. S is the opacity while a note is held, 0 to 100%, with 78% as the default.

Commands: [`vid.env`](cmd-video.md#vid-env), [`vid.a`](cmd-video.md#vid-a), [`vid.d`](cmd-video.md#vid-d), [`vid.s`](cmd-video.md#vid-s), [`vid.r`](cmd-video.md#vid-r).

### Blend

Place: CREATE, under MORE in the panel.

Says how the layer combines with the layers below it. ADD adds the light. MULTIPLY darkens. SCREEN lightens without clipping. DIFFERENCE subtracts one from the other. KEY covers what is below, except where the layer has colour 0. Layer 1 starts with KEY and layer 2 with ADD.

Commands: [`vid.blend`](cmd-video.md#vid-blend).

### Words

Place: CREATE and MIX, on a layer of type WORDS.

The field holds the words, up to 49 characters. A slash starts line two. When the field is empty the layer shows the words that a track sings. The first list is the font, one of 20. The second is the finish: CHROME, AIRBRUSH, NEON or SOLID.

Commands: [`vid.text`](cmd-video.md#vid-text), [`vid.font`](cmd-video.md#vid-font), [`vid.look`](cmd-video.md#vid-look).

### Clip

Place: CREATE and MIX, on a layer of type CLIP.

The first list picks the clip slot, 1 to 8. The two fields are the first and last frames of the loop. LOOP FROM is F1 to F64. LOOP TO is F1 to F64 or END, the default. The loop button plays the clip forwards and backwards. STEP can move the film with time, one frame for each note, or by pitch.

Commands: [`vid.clip`](cmd-video.md#vid-clip), [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.loopB`](cmd-video.md#vid-loopb), [`vid.ping`](cmd-video.md#vid-ping).

### Design, effect and own wipe

Place: CREATE, when the song has picture designs.

DESIGN picks the program that a USER layer draws. EFFECT applies a picture effect to the layer. OWN WIPE names the wipe that a cue uses when it is set to ITS OWN. The pencil opens the design as blocks in DESIGN, and the brackets open it as a script. The effects and wipes in the song are made in DESIGN.

Commands: [`vid.prog`](cmd-video.md#vid-prog), [`vid.fx`](cmd-video.md#vid-fx), [`vid.wprog`](cmd-video.md#vid-wprog).

### Mix

Place: MORE, then MIX.

Has a strip for each layer: its type, mute, solo, FADER for the opacity, and NOTES. NOTES is the track whose notes and pitch drive the layer, or NONE. SHOWS gives the note and the opacity now. The card below has EDIT, SEED, SPEED, MOVE and ENVELOPE. NOTES or SYLLABLES says what starts the envelope. LEVEL makes the opacity follow the loudness of the track.

Commands: [`vid.mute`](cmd-video.md#vid-mute), [`vid.from`](cmd-video.md#vid-from), [`vid.trig`](cmd-video.md#vid-trig), [`vid.level`](cmd-video.md#vid-level).

### Output and social format

Place: OUTPUT, the first panel.

FULL, 16:9 YT, 9:16 REEL and 1:1 SQ draw a frame over the picture to show how a shared video is cropped. TITLE CARD shows the name, key and tempo of the song in that frame. SNAPSHOT PNG saves the framed picture as a file.

Commands: [`vid.social`](cmd-video.md#vid-social), [`vid.titleCard`](cmd-video.md#vid-titlecard), [`vid.snapshot`](cmd-video.md#vid-snapshot).

### Frame rate, size and screen

Place: OUTPUT, the first panel.

The frame rate is 30 FPS, the default, or 25 FPS, which leaves more cycles for each frame. The size is 320x200 or WIDE, 384 by 216. SCREEN draws the picture SHARP, SOFT or TV, with the lines of a television. ANTIALIAS smooths jagged edges: OFF, LOW or HIGH. HIGH costs more.

Commands: [`vid.fps`](cmd-video.md#vid-fps), [`vid.wide`](cmd-video.md#vid-wide), [`vid.screen`](cmd-video.md#vid-screen), [`vid.aa`](cmd-video.md#vid-aa).

### Pulse, smear and stutter

Place: OUTPUT, the first panel.

PULSE lifts the light every 1 BAR, 2 BEATS or 1 BEAT, or is OFF. DEPTH is 0 to 25%. SMEAR, OFF to 100%, keeps part of the last frame, so that movement leaves a trail. STUTTER holds a frame for 1 to 60 frames, and MIX is how much of it returns. It is not available in WIDE. SCANLINES, OFF to 100%, darkens every other line.

Commands: [`vid.pulse`](cmd-video.md#vid-pulse), [`vid.depth`](cmd-video.md#vid-depth), [`vid.trails`](cmd-video.md#vid-trails), [`vid.echo`](cmd-video.md#vid-echo), [`vid.echoMix`](cmd-video.md#vid-echomix), [`vid.scan`](cmd-video.md#vid-scan).

### Cartridge and disk

Place: OUTPUT, the second panel.

The cartridge holds eight typefaces and the disk eight more. EJECT CART and EJECT DISK take them out, and LOAD CART and LOAD DISK put them back. While one is out, words in its faces appear in SANS. A red button means that the song uses a face that is out.

Commands: [`vid.cart`](cmd-video.md#vid-cart), [`vid.disk`](cmd-video.md#vid-disk).

### Karaoke

Place: OUTPUT, the third panel.

KARAOKE shows the words of a singing track over the picture, a syllable at a time. SINGER picks the track. PITCH BARS adds its notes as bars. SING ALONG listens to the microphone, draws your pitch and gives a score. RENDER KARAOKE makes a film file of the whole song. While it runs the button reads STOP THE RENDER.

Commands: [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaBars`](cmd-video.md#vid-karabars), [`vid.karaFrom`](cmd-video.md#vid-karafrom), [`vid.karaSing`](cmd-video.md#vid-karasing), [`vid.render`](cmd-video.md#vid-render).

### Cues

Place: MORE, then CUES.

A cue is an instruction at a bar, and every clip starts with one. ADD makes a cue and WORDS a words cue. A row has BAR, LAYER, DOES, the wipe or the words, and BEATS. DOES is CUT IN, CUT OUT, WIPE IN, WIPE OUT or WORDS. The play button plays from one bar before, and the cross deletes. During playback a colour marks the cues in force.

Commands: [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.cueCh`](cmd-video.md#vid-cuech), [`vid.cueDo`](cmd-video.md#vid-cuedo), [`vid.cuePlay`](cmd-video.md#vid-cueplay), [`vid.cueDel`](cmd-video.md#vid-cuedel).

### Words cues

Place: STAGE and MORE, then CUES.

A words cue changes the text of a layer of type WORDS from its bar on. The text has up to 49 characters, and a slash starts line two. It stays until the next words cue on that layer. An empty cue brings back the layer's own words.

Commands: [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.cueText`](cmd-video.md#vid-cuetext).

### Wipes

Place: MORE, then WIPES, or CHOOSE WIPE on a clip.

A wipe is a shape that uncovers the new picture. The list picks a family, and the sheet shows its wipes, of 372 in all. The numbers turn the page. TRY runs the wipe once on the picture. With a wipe cue selected, a click gives the cue that wipe. SCRIPT opens the wipe as a program. ITS OWN uses the wipe set on the layer.

Commands: [`vid.wipeFam`](cmd-video.md#vid-wipefam), [`vid.wipePage`](cmd-video.md#vid-wipepage), [`vid.wipeTry`](cmd-video.md#vid-wipetry).

### The edge of a wipe

Place: WIPES, with a wipe cue selected.

SOFT, 0 to 64, blurs the edge, and 0 is a hard line. EDGE, 0 to 32, adds a band of colour, and 0 is none. The list beside it is the colour of the band: WHITE, BLACK, GOLD, RED, CYAN, MAGENTA, GREEN or BLUE. The last button reverses the wipe. All start at 0 or off.

Commands: [`vid.cueSoft`](cmd-video.md#vid-cuesoft), [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueBcol`](cmd-video.md#vid-cuebcol), [`vid.cueRev`](cmd-video.md#vid-cuerev).

### Clips

Place: MORE, then CLIPS.

Lists the slots that hold a picture or a film, up to eight. CLIP MEMORY shows how much of the 4096 KB is used. ADD fills the first empty slot FROM THE LIBRARY, FROM A FILE or with THE TEST CARD. The cross empties a slot. NAME and NOTE describe the clip. MORE shows its TITLE, YEAR, CAT. NO. and LICENCE.

Commands: [`vid.clipPick`](cmd-video.md#vid-clippick), [`vid.clipFill`](cmd-video.md#vid-clipfill), [`vid.clipImport`](cmd-video.md#vid-clipimport), [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipDel`](cmd-video.md#vid-clipdel), [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipNote`](cmd-video.md#vid-clipnote), [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipYear`](cmd-video.md#vid-clipyear), [`vid.clipCat`](cmd-video.md#vid-clipcat), [`vid.clipLicence`](cmd-video.md#vid-cliplicence).

### Library films

Place: MORE, then LIBRARY, with FILMS on.

Shows 26 short films. A click plays one in its tile, and a double-click puts it in the slot. The first list is the slot, 1 to 8. The second is how many of its 64 frames to bring: MOST, 8, 16, 32 or 64. Fewer frames give a rougher loop. PUT IN copies the film. The fields describe it, and changes to them stay on this machine.

Commands: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libName`](cmd-video.md#vid-libname), [`vid.libNote`](cmd-video.md#vid-libnote), [`vid.libTitle`](cmd-video.md#vid-libtitle), [`vid.libYear`](cmd-video.md#vid-libyear), [`vid.libCat`](cmd-video.md#vid-libcat), [`vid.libLicence`](cmd-video.md#vid-liblicence), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.libLen`](cmd-video.md#vid-liblen), [`vid.libPut`](cmd-video.md#vid-libput).

### Clip art

Place: MORE, then LIBRARY, with CLIP ART on.

Holds icons in 12 categories. Click an icon to see it enlarged. Its size is 16, 32 or 64 pixels. PUT IN SLOT makes it a picture for a CLIP layer or for a SPRITE in MOTION. STAMP IN PAINT makes it the brush of the PAINT editor.

Commands: [`vid.libKind`](cmd-video.md#vid-libkind), [`vid.artCat`](cmd-video.md#vid-artcat), [`vid.artPick`](cmd-video.md#vid-artpick), [`vid.artSize`](cmd-video.md#vid-artsize), [`vid.artPut`](cmd-video.md#vid-artput), [`vid.artBrush`](cmd-video.md#vid-artbrush).

### Photos

Place: MORE, then LIBRARY, with PHOTOS on.

Holds photographs in eight categories. A click shows the photographer and the licence. PUT IN SLOT copies the photograph and its credit to a clip slot. RETOUCH IN PAINT opens it in the PHOTO panel of the PAINT editor.

Commands: [`vid.photoCat`](cmd-video.md#vid-photocat), [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.photoPut`](cmd-video.md#vid-photoput), [`vid.photoPaint`](cmd-video.md#vid-photopaint), [`vid.libOpen`](cmd-video.md#vid-libopen).

### Broadcast playlist

Place: MORE, then BROADCAST PLAYLIST.

A list of up to 24 items, each a picture with words and music, that plays in a loop in place of the song. A tile selects an item and + adds one. The numbers turn the page. ON AIR starts the loop and OFF AIR ends it. The playlist stays in this browser and is not part of the song. Undo does not reach it.

Commands: [`vid.blocksAir`](cmd-video.md#vid-blocksair), [`vid.boxPick`](cmd-video.md#vid-boxpick), [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxPage`](cmd-video.md#vid-boxpage).

### The picture of an item

Place: BROADCAST PLAYLIST, under the tiles.

The arrows move the item earlier or later. Next come the copy, SKIP, which leaves the item out, and delete. SCENE picks a generator or copies a scene of the song. The list beside it picks a preset, and the dice a random picture. WORDS is CARD for your own text, CLOCK, WEATHER, NONE or AD. The font and the finish are beside it.

Commands: [`vid.boxMove`](cmd-video.md#vid-boxmove), [`vid.boxDup`](cmd-video.md#vid-boxdup), [`vid.boxSkip`](cmd-video.md#vid-boxskip), [`vid.boxDel`](cmd-video.md#vid-boxdel), [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxPre`](cmd-video.md#vid-boxpre), [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.boxKind`](cmd-video.md#vid-boxkind), [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.boxLook`](cmd-video.md#vid-boxlook), [`vid.boxText`](cmd-video.md#vid-boxtext).

### The music and length of an item

Place: BROADCAST PLAYLIST, the lower rows.

CRAWL is a line that moves along the bottom, up to 120 characters. MUSIC is the song, one of its scenes, the band or silence. The length is SECONDS, 2 to 600, BARS, 1 to 128, or SONG. EVERY plays the item in every loop or once in 2 to 8. IN BY is the wipe that brings it in, or CUT.

Commands: [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl), [`vid.boxMusic`](cmd-video.md#vid-boxmusic), [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxSecs`](cmd-video.md#vid-boxsecs), [`vid.boxBars`](cmd-video.md#vid-boxbars), [`vid.boxEvery`](cmd-video.md#vid-boxevery), [`vid.boxWipe`](cmd-video.md#vid-boxwipe).

### An ad

Place: BROADCAST PLAYLIST, with WORDS set to AD.

Plays a short commercial for an invented business: two pictures, a wipe between them and its own words. The list picks the ad. Its pictures and words are fixed. The crawl, the music and the length can change.

Commands: [`vid.boxAd`](cmd-video.md#vid-boxad).

### Motion: the scene

Place: MOTION, the panel and the strip under the stage.

The strip chooses a scene or starts one. The name is the first field. BARS is the length, 1 to 16. LOOP repeats the scene, or holds its last frame when off. REMOVE deletes it. PLAYS INTO is its clip slot, 1 to 8. SET LAYER DEFAULT shows it on a layer without a clip. BACKGROUND is a colour, 0 to 255, and 0 is transparent.

Commands: [`motion.scene`](cmd-motion.md#motion-scene), [`motion.name`](cmd-motion.md#motion-name), [`motion.new`](cmd-motion.md#motion-new), [`motion.remove`](cmd-motion.md#motion-remove), [`motion.bars`](cmd-motion.md#motion-bars), [`motion.slot`](cmd-motion.md#motion-slot), [`motion.bg`](cmd-motion.md#motion-bg), [`motion.loop`](cmd-motion.md#motion-loop), [`motion.air`](cmd-motion.md#motion-air), [`motion.tab`](cmd-motion.md#motion-tab).

### Motion: the shapes

Place: MOTION, the top of the panel.

LINE, BOX, OVAL, POLY, TEXT and SPRITE add a shape. A SPRITE shows a picture from a clip slot. The buttons below select a shape. REMOVE deletes it, and the two beside it move it behind or in front. MOVE, PATH and DRAW say what a drag on the stage does: move the shape, draw its path, or draw the corners of a POLY.

Commands: [`motion.add`](cmd-motion.md#motion-add), [`motion.del`](cmd-motion.md#motion-del), [`motion.pick`](cmd-motion.md#motion-pick), [`motion.raise`](cmd-motion.md#motion-raise), [`motion.points`](cmd-motion.md#motion-points), [`motion.tool`](cmd-motion.md#motion-tool).

### Motion: shape

Place: MOTION, the SHAPE tab.

COLOUR is 0 to 255. FILL is FILLED or OUTLINE. WIDTH is 1 to 640 pixels and HEIGHT 1 to 400. SIDES, for a POLY, is 3 to 24. FOLLOW turns the shape along its path. VELOCITY, 0 to 100, is how far a note's velocity scales each move. PITCH lets the newest note set the place: X, Y or PATH. A TEXT has a field for its words and a FACE.

Commands: [`motion.text`](cmd-motion.md#motion-text), [`motion.set`](cmd-motion.md#motion-set).

### Motion: keys

Place: MOTION, the timeline and the SHAPE tab.

A key saves the pose of a shape at a time. Click the timeline to move the cursor. The arrows go to the next key. SET KEY saves the pose and DROP KEY removes it. TWEEN is how the shape moves to the next key: LINEAR is steady, STEP waits and jumps, and seven others curve. WAIT holds the key until the track in NOTES plays a note.

Commands: [`motion.at`](cmd-motion.md#motion-at), [`motion.key`](cmd-motion.md#motion-key), [`motion.keyDel`](cmd-motion.md#motion-keydel), [`motion.keyGo`](cmd-motion.md#motion-keygo), [`motion.ease`](cmd-motion.md#motion-ease), [`motion.path`](cmd-motion.md#motion-path), [`motion.wait`](cmd-motion.md#motion-wait), [`motion.track`](cmd-motion.md#motion-track).

### Motion: the pose

Place: MOTION, the foot of the SHAPE tab.

X and Y are the centre in pixels. SIZE is 1 to 800%. ROTATE is -1440 to 1440 degrees. ALONG PATH, 0 to 1000, appears when the shape has a path. A solid adds Z, its depth, TILT and SPIN. A change is saved at the cursor.

Commands: [`motion.pose`](cmd-motion.md#motion-pose).

### Motion: layer

Place: MOTION, the LAYER tab, or MOVE on a layer.

Moves a whole layer of the picture. X is -320 to 320 pixels and Y -200 to 200. ZOOM is 13 to 400%. DISTANCE, 64 to 1024, is how far the eye is: less gives more perspective. ROT X tilts, ROT Y turns and ROT Z spins, each -360 to 360 degrees. RESET puts the layer back in the middle.

Commands: [`vid.x`](cmd-video.md#vid-x), [`vid.y`](cmd-video.md#vid-y), [`vid.zoom`](cmd-video.md#vid-zoom), [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotY`](cmd-video.md#vid-roty), [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.eye`](cmd-video.md#vid-eye), [`motion.layer`](cmd-motion.md#motion-layer), [`motion.home`](cmd-motion.md#motion-home).

### 3d: the solids

Place: 3D, the top of the panel.

LIBRARY shows several hundred solids in 12 folders, with a field to find one by name. A click adds a solid. The import button reads an OBJ or STL model and simplifies it. SPIN adds two keys that turn the solid once in the scene. The SHAPE tab has SHADE, FLAT, SMOOTH or WIRE, and DITHER, which mixes two colours into more shades.

Commands: [`solid.add`](cmd-sound.md#solid-add), [`solid.lib`](cmd-sound.md#solid-lib), [`solid.folder`](cmd-sound.md#solid-folder), [`solid.find`](cmd-sound.md#solid-find), [`solid.import`](cmd-sound.md#solid-import), [`solid.spin`](cmd-sound.md#solid-spin).

### 3d: camera and light

Place: 3D, the SCENE tab.

ORBIT, CAM TILT and DISTANCE place the camera. AMBIENT, 0 to 100, lights every face evenly. Two lights each have ANGLE, HEIGHT and LEVEL, 0 to 100. The second starts at 0. + CAM saves the camera and the lights as a key at the cursor. The button beside it removes the key, and the TWEEN list says how the camera moves on.

Commands: [`solid.cam`](cmd-sound.md#solid-cam), [`solid.light`](cmd-sound.md#solid-light), [`solid.amb`](cmd-sound.md#solid-amb), [`solid.camKey`](cmd-sound.md#solid-camkey), [`solid.camKeyDel`](cmd-sound.md#solid-camkeydel), [`solid.camEase`](cmd-sound.md#solid-camease).

### 3d: chart

Place: 3D, CHART beside LIBRARY.

Draws numbers as a solid. Type up to eight, each with a name, such as SALES 42, RENT 18. CHART in the SHAPE tab is PIE, BARS, LINE or AREA. PULL moves one slice of a pie out, and 0 is none. GROW adds keys that build the chart during the first bar.

Commands: [`solid.data`](cmd-sound.md#solid-data), [`solid.grow`](cmd-sound.md#solid-grow).

## Related topics

- [Pictures](../pictures.md)
- [Video](../video.md)
- [Picture programs](../spl-pictures.md)
- [Exporting](../exporting.md)
- [STELLATE on a phone](../phone.md)
