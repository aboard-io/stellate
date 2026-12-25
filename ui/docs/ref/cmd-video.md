# Video commands

<!-- reference -->

The `vid` commands make the picture that plays with a song. Four layers are drawn one over the other, and cues in the sequence change what a layer shows from bar to bar.

Each layer has a generator that draws it, a fader, and a place in space. Layers are counted from 0 at the back to 3 in front. A new song has WORDS on layer 0, PLASMA on layer 1, CYCLE on layer 2 and BARS on layer 3. The faders of the last two start at 0. A command that names a layer also selects it. Bars, cues, scenes and clip slots are counted from 0. A **scene** is a saved picture that cues can place again and again, and a **clip slot** holds a film or a picture. Commands that only change what the page shows leave the song as it is. The first command that changes the picture of a song stores all four layers at once, and an example then shows `song.video: added a map`.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`film.add`](#film-add) | Adds a scene after scene `i`. |
| [`film.change`](#film-change) | Sets how a scene comes in: the kind of change, how many beats it takes, the soft edge of a wipe, its line, its angle and its direction. |
| [`film.dup`](#film-dup) | Copies scene `i` and puts the copy after it, with 2 added to its name. |
| [`film.fx`](#film-fx) | Adds, changes or removes a picture effect on one thing. |
| [`film.grade`](#film-grade) | Adjusts the light and colour of one thing before its effects. |
| [`film.key`](#film-key) | Sets a key to mark where a thing is or how it looks on a beat. |
| [`film.layer`](#film-layer) | Shows or hides everything on one of the four layers of a scene. |
| [`film.link`](#film-link) | Makes the film follow the music: it gets one scene for each section of the song, and a repeated section shares the picture of its scene. |
| [`film.load`](#film-load) | Puts a whole film in the place of the song's film. |
| [`film.move`](#film-move) | Moves scene `i` to another place in the film. |
| [`film.own`](#film-own) | Gives a section a picture of its own, begun from the one its scene has, so that a change shows in this section only. |
| [`film.place`](#film-place) | Moves a thing to a beat or a layer of the scene, or sets how long it lasts. |
| [`film.put`](#film-put) | Puts a thing in a scene, over the others of its layer: words, a photo, a clip, a pattern or a solid. |
| [`film.rate`](#film-rate) | Sets how fast a clip plays and which way it runs. |
| [`film.remove`](#film-remove) | Takes scene `i` out of the film. |
| [`film.ripple`](#film-ripple) | Removes a thing and shifts later things on the same layer earlier by its length. |
| [`film.set`](#film-set) | Sets what a scene is: its name, its background colour, its colour and how many bars it lasts. |
| [`film.source`](#film-source) | Chooses the part of a film that a clip shows. |
| [`film.split`](#film-split) | Cuts a thing in two so you can edit each part separately. |
| [`film.thingDup`](#film-thingdup) | Copies a thing and puts the copy over it, a little to one side, with Copy at the end of its name. |
| [`film.thingOrder`](#film-thingorder) | Brings a thing over the others, or puts it behind them. |
| [`film.thingRemove`](#film-thingremove) | Takes a thing out of a scene. |
| [`film.thingSet`](#film-thingset) | Sets what a thing is: where it stands at the start and at the end, its colour, blend, text, speed and fades, and the settings of its kind. |
| [`film.thingShow`](#film-thingshow) | Shows a thing, or hides it. |
| [`film.thingSwap`](#film-thingswap) | Puts another thing in the place of one. |
| [`film.trim`](#film-trim) | Shortens or extends a thing at either end. |
| [`vid.a`](#vid-a) | Sets the attack of the layer's envelope: the time from the start of a note to full strength. |
| [`vid.aa`](#vid-aa) | Sets how much the slanted edges in the picture are smoothed. |
| [`vid.backdrop`](#vid-backdrop) | Saves a scene drawn by a generator among the scenes of the song. |
| [`vid.blend`](#vid-blend) | Sets how a layer mixes with the layers behind it. |
| [`vid.boxAd`](#vid-boxad) | Chooses the advertisement that an item plays. |
| [`vid.boxAdd`](#vid-boxadd) | Adds an item to the end of the playlist: a picture with words over it and music under it. |
| [`vid.boxBars`](#vid-boxbars) | Sets how many bars an item lasts, when `vid.boxLen` counts bars. |
| [`vid.boxBg`](#vid-boxbg) | Chooses the picture of an item. |
| [`vid.boxCrawl`](#vid-boxcrawl) | Sets a line of words that runs along the bottom of the picture while an item shows. |
| [`vid.boxDel`](#vid-boxdel) | Deletes an item of the playlist. |
| [`vid.boxDup`](#vid-boxdup) | Adds a copy of an item after it. |
| [`vid.boxEvery`](#vid-boxevery) | Sets how often an item plays as the playlist goes around. |
| [`vid.boxFont`](#vid-boxfont) | Chooses the typeface of an item's words. |
| [`vid.boxKind`](#vid-boxkind) | Chooses what an item shows over its picture. |
| [`vid.boxLen`](#vid-boxlen) | Chooses how the length of an item is counted. |
| [`vid.boxLook`](#vid-boxlook) | Chooses how the letters of an item are finished. |
| [`vid.boxMove`](#vid-boxmove) | Moves an item one place earlier or later in the playlist. |
| [`vid.boxMusic`](#vid-boxmusic) | Chooses the music of an item. |
| [`vid.boxPick`](#vid-boxpick) | Selects an item of the playlist, so that its settings are shown. |
| [`vid.boxPre`](#vid-boxpre) | Sets the picture of an item to one of its ready-made looks. |
| [`vid.boxRandom`](#vid-boxrandom) | Gives an item a new picture by chance: another generator with other settings. |
| [`vid.boxSecs`](#vid-boxsecs) | Sets how many seconds an item lasts, when `vid.boxLen` counts seconds. |
| [`vid.boxSkip`](#vid-boxskip) | Leaves an item out when the playlist runs, or takes it in again. |
| [`vid.boxText`](#vid-boxtext) | Sets the words of an item. |
| [`vid.boxWipe`](#vid-boxwipe) | Chooses the wipe with which an item comes in over the one before. |
| [`vid.capture`](#vid-capture) | Saves what a layer draws now as a scene of the song, and makes the cues of the layer use that scene. |
| [`vid.cart`](#vid-cart) | Takes out the cartridge with the typefaces 4 to 11, or puts it back. |
| [`vid.clip`](#vid-clip) | Chooses the clip slot that a CLIP layer plays. |
| [`vid.clipCat`](#vid-clipcat) | Writes down the number that the film of a clip has in the catalogue it comes from. |
| [`vid.clipDel`](#vid-clipdel) | Empties a clip slot. |
| [`vid.clipFill`](#vid-clipfill) | Opens the film library to choose a film for a clip slot. |
| [`vid.clipImport`](#vid-clipimport) | Asks for a picture or a film file and puts it into a clip slot. |
| [`vid.clipLength`](#vid-cliplength) | Sets how many bars a scene stays on its layer. |
| [`vid.clipLicence`](#vid-cliplicence) | Writes down who owns the film of a clip and how it may be used. |
| [`vid.clipName`](#vid-clipname) | Names the clip in a slot. |
| [`vid.clipNote`](#vid-clipnote) | Writes a note about the clip in a slot. |
| [`vid.clipPick`](#vid-clippick) | Selects a clip slot, so that its name, its note and its source are shown. |
| [`vid.clipTest`](#vid-cliptest) | Fills a clip slot with a short film of moving color bars, to try a layer or a cue with. |
| [`vid.clipTitle`](#vid-cliptitle) | Writes down the film that a clip comes from. |
| [`vid.clipYear`](#vid-clipyear) | Writes down when the film of a clip was made. |
| [`vid.cueAdd`](#vid-cueadd) | Adds a cue to the sequence: a moment at which a layer comes in or goes out. |
| [`vid.cueBar`](#vid-cuebar) | Moves a cue to another bar. |
| [`vid.cueBcol`](#vid-cuebcol) | Sets the color of the band along the edge of a wipe. |
| [`vid.cueBeats`](#vid-cuebeats) | Sets how long the wipe of a cue takes. |
| [`vid.cueBorder`](#vid-cueborder) | Sets how wide the band of color along the edge of a wipe is. |
| [`vid.cueCh`](#vid-cuech) | Moves a cue to another layer. |
| [`vid.cueDel`](#vid-cuedel) | Deletes a cue. |
| [`vid.cueDo`](#vid-cuedo) | Sets what a cue does to its layer. |
| [`vid.cuePlay`](#vid-cueplay) | Moves the song to the bar before a cue, so that playing shows the cue. |
| [`vid.cueRev`](#vid-cuerev) | Runs the wipe of a cue the other way, or the normal way again. |
| [`vid.cueSoft`](#vid-cuesoft) | Sets how soft the edge of a wipe is. |
| [`vid.cueText`](#vid-cuetext) | Changes the words that a WORDS cue shows. |
| [`vid.cueWipe`](#vid-cuewipe) | Chooses the pattern of the wipe that a cue uses. |
| [`vid.cueWords`](#vid-cuewords) | Changes the text of a WORDS layer from a bar on. |
| [`vid.d`](#vid-d) | Sets the decay of the layer's envelope: the time from full strength to the sustain level. |
| [`vid.depth`](#vid-depth) | Sets how much brighter `vid.pulse` makes the picture on the beat. |
| [`vid.disk`](#vid-disk) | Puts in the disk with the typefaces 12 to 19, or takes it out. |
| [`vid.echo`](#vid-echo) | Holds a picture from time to time and mixes it over the moving one, so that the picture stutters. |
| [`vid.echoMix`](#vid-echomix) | Sets how strongly the held picture from `vid.echo` shows. |
| [`vid.env`](#vid-env) | Lets notes shape how strongly a layer shows, or stops that. |
| [`vid.eye`](#vid-eye) | Sets how far the viewer is from a layer. |
| [`vid.fader`](#vid-fader) | Sets how strongly a layer shows over the layers behind it. |
| [`vid.findClip`](#vid-findclip) | Opens the sequence at a cue and selects it. |
| [`vid.font`](#vid-font) | Chooses the typeface of a WORDS layer. |
| [`vid.fps`](#vid-fps) | Sets how many frames the video draws in a second. |
| [`vid.from`](#vid-from) | Chooses the track whose notes and loudness drive a layer. |
| [`vid.full`](#vid-full) | Fills the window with the picture, or goes back. |
| [`vid.fullOff`](#vid-fulloff) | Goes back from the full picture to the page. |
| [`vid.fx`](#vid-fx) | Puts a picture effect from the design page on a layer, or takes it off. |
| [`vid.gen`](#vid-gen) | Chooses the generator that draws a layer when no cue has given it a scene. |
| [`vid.generatorName`](#vid-generatorname) | Renames a saved scene, everywhere it appears. |
| [`vid.independent`](#vid-independent) | Gives a cue its own copy of its scene. |
| [`vid.join`](#vid-join) | Sets how a scene follows the scene before it on the same layer. |
| [`vid.kara`](#vid-kara) | Shows the words that a track sings over the picture, each syllable lit as it is sung, or hides them. |
| [`vid.karaBars`](#vid-karabars) | Shows the notes of the singer as bars above the words, higher for a higher note, or hides them. |
| [`vid.karaFrom`](#vid-karafrom) | Chooses the track whose words are shown. |
| [`vid.karaSing`](#vid-karasing) | Listens to the microphone and draws the sung pitch as a line on the note bars, with a score. |
| [`vid.knob`](#vid-knob) | Sets one of the settings that belong to the generator of a layer. |
| [`vid.layer`](#vid-layer) | Sets what a layer shows when no cue changes it, from a saved scene or a slot. |
| [`vid.level`](#vid-level) | Lets the loudness of a track set how strongly a layer shows, or stops that. |
| [`vid.libCat`](#vid-libcat) | Changes the catalogue number that the library gives for a film. |
| [`vid.libKind`](#vid-libkind) | Chooses what the library shows. |
| [`vid.libLen`](#vid-liblen) | Sets how many frames of a film the library brings into a slot. |
| [`vid.libLicence`](#vid-liblicence) | Changes what the library says about who owns a film and how it may be used. |
| [`vid.libName`](#vid-libname) | Renames a film of the library. |
| [`vid.libNote`](#vid-libnote) | Writes a note about a film of the library. |
| [`vid.libOpen`](#vid-libopen) | Opens the library of films and photos. |
| [`vid.libPick`](#vid-libpick) | Selects a film of the library, so that its note and its source are shown. |
| [`vid.libPut`](#vid-libput) | Puts the selected film of the library into a clip slot, with its note and its source. |
| [`vid.libSlot`](#vid-libslot) | Chooses the clip slot that films, icons and photos from the library go into. |
| [`vid.libTitle`](#vid-libtitle) | Changes the title of the film that a library clip comes from. |
| [`vid.libYear`](#vid-libyear) | Changes the year that the library gives for a film. |
| [`vid.look`](#vid-look) | Chooses how the letters of a WORDS layer are finished. |
| [`vid.loopA`](#vid-loopa) | Sets the frame at which the loop of a clip starts. |
| [`vid.loopB`](#vid-loopb) | Sets the frame at which the loop of a clip ends. |
| [`vid.mangle`](#vid-mangle) | Changes how a scene plays at one cue, without changing the scene. |
| [`vid.mute`](#vid-mute) | Hides a layer and keeps its fader where it is, or shows it again. |
| [`vid.photoCat`](#vid-photocat) | Chooses which group of photos the library shows. |
| [`vid.photoPaint`](#vid-photopaint) | Opens the selected photo on the paint page, where its colors can be changed. |
| [`vid.photoPick`](#vid-photopick) | Selects a photo of the library, so that its card is shown. |
| [`vid.photoPut`](#vid-photoput) | Puts the selected photo into the clip slot from `vid.libSlot`, with its card. |
| [`vid.ping`](#vid-ping) | Makes the loop of a clip run forward and then backward, or forward only. |
| [`vid.place`](#vid-place) | Puts a scene or a clip on a layer from a bar on. |
| [`vid.preset`](#vid-preset) | Sets the generator of a layer to one of its ready-made looks. |
| [`vid.prog`](#vid-prog) | Chooses which picture design of the song a USER layer draws. |
| [`vid.pulse`](#vid-pulse) | Makes the whole picture a little brighter in time with the song. |
| [`vid.r`](#vid-r) | Sets the release of the layer's envelope: the time from the end of a note until the layer is gone. |
| [`vid.random`](#vid-random) | Gives the generator of a layer new settings and a new seed by chance. |
| [`vid.render`](#vid-render) | Makes a film file of the whole song with its picture. |
| [`vid.rotX`](#vid-rotx) | Tilts a layer toward the viewer or away, around a line across the screen. |
| [`vid.rotY`](#vid-roty) | Turns a layer to the left or the right like a door, around an upright line. |
| [`vid.rotZ`](#vid-rotz) | Turns a layer on the screen like a wheel. |
| [`vid.s`](#vid-s) | Sets the sustain of the layer's envelope: how strongly the layer shows while a note is held. |
| [`vid.saveVariation`](#vid-savevariation) | Saves the scene of a cue, with the changes from `vid.mangle`, as a new scene. |
| [`vid.scan`](#vid-scan) | Darkens every second line of the picture, as a television tube shows it. |
| [`vid.screen`](#vid-screen) | Chooses how the pixels of the picture are drawn on the screen. |
| [`vid.scrub`](#vid-scrub) | Shows the picture as it is at one moment of the song. |
| [`vid.seed`](#vid-seed) | Sets the number from which a generator draws its colors and shapes. |
| [`vid.sel`](#vid-sel) | Selects a layer, so that its settings are shown. |
| [`vid.showMusic`](#vid-showmusic) | Shows the notes of the song above the layers in the sequence, or hides them. |
| [`vid.social`](#vid-social) | Frames the picture for the place where the film is shown. |
| [`vid.solo`](#vid-solo) | Shows a layer alone, or ends that. |
| [`vid.source`](#vid-source) | Opens the settings and the ready-made looks of a layer's generator. |
| [`vid.speed`](#vid-speed) | Sets how fast the generator of a layer moves. |
| [`vid.text`](#vid-text) | Sets the words that a WORDS layer shows from the start of the song. |
| [`vid.timeZoom`](#vid-timezoom) | Sets how many bars of the sequence fit in the window. |
| [`vid.title`](#vid-title) | Saves a scene of words among the scenes of the song. |
| [`vid.titleCard`](#vid-titlecard) | Shows the title, the key and the tempo of the song in the frame from `vid.social`, or hides them. |
| [`vid.trails`](#vid-trails) | Sets how much of the last picture stays while the next is drawn, so that movement leaves a smear. |
| [`vid.trig`](#vid-trig) | Chooses what starts the envelope of a layer. |
| [`vid.visible`](#vid-visible) | Shows or hides a layer. |
| [`vid.wide`](#vid-wide) | Sets the size of the picture. |
| [`vid.wipeFam`](#vid-wipefam) | Chooses the family of wipes that the sheet of wipes shows. |
| [`vid.wipeSheet`](#vid-wipesheet) | Opens the sheet of all wipes to choose one for a cue. |
| [`vid.wipeTry`](#vid-wipetry) | Runs a wipe once over the picture, to see it. |
| [`vid.wprog`](#vid-wprog) | Chooses the wipe design that a layer uses for cues whose wipe is -2. |
| [`vid.x`](#vid-x) | Moves a layer to the left or the right. |
| [`vid.y`](#vid-y) | Moves a layer up or down. |
| [`vid.zoom`](#vid-zoom) | Sets the size of a layer around its middle. |

## film.add

```text
film.add i=WHOLE [from=MAP] [scene=MAP]
```

Adds a scene after scene `i`. A film that follows the music gets a new section with it.

Table: Arguments of film.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `scene` | map | No |  |  | The scene to add, a map with `name`, `bars`, `bg` and `objects`. Without it, a plain scene. |

Changes: the film; for a film that follows the music, the scenes and sections too.

Errors: The film has 512 scenes at most.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.add i=0 scene={name:"BRIDGE",bars:4}
say song.film.scenes[1].name
```

```result
BRIDGE
```

See also: [`film.dup`](cmd-video.md#film-dup), [`film.remove`](cmd-video.md#film-remove).

## film.change

```text
film.change i=WHOLE [from=MAP] set=MAP
```

Sets how a scene comes in: the kind of change, how many beats it takes, the soft edge of a wipe, its line, its angle and its direction.

Table: Arguments of film.change

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `set` | map | Yes |  |  | The change: `mode` such as `"CUT"` or `"CROSSFADE"`, `beats`, `soft`, `border`, `bcol`, `angle`, `rev`, `amount` and `set`, a glitch wipe's own settings, such as `{floor:8}`. |

Changes: the film; for a film that follows the music, the entrance of the section.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.change i=1 set={mode:"CROSSFADE", beats:4}
say song.film.scenes[1].trans
```

```result
{mode: "CROSSFADE", beats: 4}
```

See also: [`film.set`](cmd-video.md#film-set).

## film.dup

```text
film.dup i=WHOLE [from=MAP]
```

Copies scene `i` and puts the copy after it, with 2 added to its name.

Table: Arguments of film.dup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |

Needs: a film that has its own scenes. Changes: the film.

> **Note:** A film that follows the music is changed through its sections. Use `film.add` on it.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.dup i=1
say song.film.scenes.length
```

```result
3
```

See also: [`film.add`](cmd-video.md#film-add), [`film.move`](cmd-video.md#film-move).

## film.fx

```text
film.fx i=WHOLE id=ANY [from=MAP] slot=WHOLE [type=TEXT] [set=MAP]
```

Adds, changes or removes a picture effect on one thing. The effect can pulse with the beat or follow the loudness of the music.

Table: Arguments of film.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `slot` | whole number | Yes | 0 to 3 |  | The place in the list of effects, counted from 0. The effects act in order. |
| `type` | string | No |  |  | The built-in effects are `"JPEG"`, `"TABLES"`, `"DRIFT"`, `"ORDER"`, `"MELT"`, `"TAPE"`, `"SYNC"`, `"FIELDS"`, `"SPLIT"`, `"STUCK"`, `"SMEAR"`, `"TUNNEL"`, `"MIRROR"`, `"DITHER"` and `"KEY"`. Use `"OFF"` to remove an effect. Leave out `type` to adjust the effect there. |
| `set` | map | No |  |  | `amount` sets the strength from 0 to 100. The controls `a` and `b` depend on the effect and run from 0 to 100. `seed` chooses a random pattern from 1 to 9999. `colour` picks the colour to remove with `"KEY"`. `off:true` bypasses the effect. Set `drive` to `"HELD"` for steady strength, `"BEAT"` or `"BAR"` for a pulse, or `"SOUND"` to follow the sound level. `"RISE"` and `"FALL"` increase or decrease the strength over the length of the thing. |

> **Note:** The list has no gaps. A new effect goes in the first free slot if you give a higher number. Removing one moves the rest up.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.fx i=0 id=0 slot=0 type="SPLIT" set={amount:70}
film.fx i=0 id=0 slot=0 set={drive:"BEAT"}
```

```result
song.film.scenes[0].objects[0].fx[0].drive: was "HELD", now "BEAT"
```

See also: [`film.change`](cmd-video.md#film-change), [`film.dup`](cmd-video.md#film-dup), [`film.grade`](cmd-video.md#film-grade), [`film.key`](cmd-video.md#film-key).

## film.grade

```text
film.grade i=WHOLE id=ANY [from=MAP] [set=MAP]
```

Adjusts the light and colour of one thing before its effects. Set `colour` to `-100` for black and white.

Table: Arguments of film.grade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `set` | map | No |  |  | `light`, `contrast`, `colour`, `warm` and `hue` run from -100 to 100. Raising `light` by 50 adds one stop of exposure. `colour` sets the colour strength and `warm` shifts the balance from blue towards red. `fade` washes out the picture and `grain` adds specks. Both run from 0 to 100. |

> **Note:** Set a value to `0` to clear that adjustment. Leave out `set` to clear them all.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.grade i=0 id=0 set={colour:-100,grain:20}
```

```result
song.film.scenes[0].objects[0].grade: added {"colour":-100,"grain":20}
```

See also: [`film.dup`](cmd-video.md#film-dup), [`film.fx`](cmd-video.md#film-fx), [`film.key`](cmd-video.md#film-key), [`film.layer`](cmd-video.md#film-layer).

## film.key

```text
film.key i=WHOLE id=ANY [from=MAP] at=NUMBER [pose=MAP] [ease=TEXT] [off=TRUE]
```

Sets a key to mark where a thing is or how it looks on a beat. Between keys the picture changes from one pose to the next.

Table: Arguments of film.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `at` | number | Yes |  |  | The beat from the start of the thing, from 0 through its length. For a title starting on beat 8, `at=2` falls on beat 10 of the scene. |
| `pose` | map | No |  |  | `x` and `y` give the centre and `w` and `h` give the size, in percentages of the picture. `scale` and `opacity` are percentages. `rot` turns the picture. `rx` and `ry` turn a 3D shape about the X and Y axes. All three angles are in degrees. |
| `ease` | string | No |  |  | How the picture moves from this key to the next. Choose `"LINEAR"`, `"SMOOTH"`, `"EASE IN"`, `"EASE OUT"`, `"BOUNCE"` or `"STEP"`. With `"STEP"` it jumps halfway between the keys. |
| `off` | true or false | No |  |  | `true` removes the key. |

> **Note:** The command changes or removes the first key less than 1/32 of a beat from `at`. A thing holds up to 128 keys.

```spl alone
film.put i=0 thing={kind:"TEXT",text:"VERSE",at:8,len:4}
film.key i=0 id=0 at=0 pose={opacity:0}
film.key i=0 id=0 at=2 pose={opacity:100}
```

```result
song.film.scenes[0].objects[0].keys length: was 1, now 2
```

See also: [`film.fx`](cmd-video.md#film-fx), [`film.grade`](cmd-video.md#film-grade), [`film.layer`](cmd-video.md#film-layer), [`film.link`](cmd-video.md#film-link).

## film.layer

```text
film.layer i=WHOLE [from=MAP] layer=WHOLE [on=TRUE]
```

Shows or hides everything on one of the four layers of a scene.

Table: Arguments of film.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `layer` | whole number | Yes | 0 to 3 |  | The layer, 0 at the front to 3 at the back. |
| `on` | true or false | No |  |  | `true` shows, `false` hides. Without it, the command switches to the other. |

Changes: the film or the picture of the scene.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.layer i=0 layer=2 on=false
say song.film.scenes[0].layers[2].mute
```

```result
true
```

See also: [`film.thingShow`](cmd-video.md#film-thingshow).

## film.link

```text
film.link [film=MAP]
```

Makes the film follow the music: it gets one scene for each section of the song, and a repeated section shares the picture of its scene.

Table: Arguments of film.link

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `film` | map | No |  |  | A film to take the pictures from. Without it, the film the song has. |

Needs: a song with a section. Changes: the film, the scenes and the sections.

> **Note:** The order and the lengths of the scenes are then the arrangement's. Change the section to change them.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.link
say song.film.linked
```

```result
true
```

See also: [`film.own`](cmd-video.md#film-own), [`film.load`](cmd-video.md#film-load).

## film.load

```text
film.load film=MAP
```

Puts a whole film in the place of the song's film. The film then has its own strip of scenes and no longer follows the music.

Table: Arguments of film.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `film` | map | Yes |  |  | The film: a map with a list of `scenes`. Each scene may have `name`, `bars`, `bg`, `trans` and `objects`. A scene with no `id` gets one. |

Needs: a film with one scene at least. Changes: the film of the song.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
say song.film.scenes.length
```

```result
2
```

See also: [`film.link`](cmd-video.md#film-link), [`film.add`](cmd-video.md#film-add).

## film.move

```text
film.move i=WHOLE [from=MAP] to=WHOLE
```

Moves scene `i` to another place in the film.

Table: Arguments of film.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `to` | whole number | Yes |  |  | The place it goes to, counted from 0. |

Needs: a film that has its own scenes. Changes: the film.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.move i=0 to=1
say song.film.scenes[0].name
```

```result
VERSE
```

See also: [`film.dup`](cmd-video.md#film-dup).

## film.own

```text
film.own i=WHOLE [from=MAP] [on=TRUE]
```

Gives a section a picture of its own, begun from the one its scene has, so that a change shows in this section only. Used again, it goes back to the scene's picture.

Table: Arguments of film.own

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `on` | true or false | No |  |  | `true` makes the picture its own, `false` goes back to the scene's. Without it, the command switches. |

Needs: a film that follows the music. Changes: the picture of the section.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.link
film.own i=0
say song.sections[0].picture.name
```

```result
INTRO
```

See also: [`film.link`](cmd-video.md#film-link).

## film.place

```text
film.place i=WHOLE id=ANY [from=MAP] [at=NUMBER] [layer=WHOLE] [len=NUMBER] [snap=NUMBER]
```

Moves a thing to a beat or a layer of the scene, or sets how long it lasts. Other things stay in place and can overlap it.

Table: Arguments of film.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `at` | number | No |  |  | The starting beat, counted from 0 in the scene. Beat 4 starts the second bar. |
| `layer` | whole number | No |  |  | The layer, 0 at the front to 3 at the back. |
| `len` | number | No |  |  | The length in beats, at least 1/16 of a beat. Use `0` to last to the end of the scene. |
| `snap` | number | No |  |  | The grid spacing in beats. Use `0` for no snapping. Rounds only `at` to the nearest multiple of this value from the start of the scene. Use `1` for whole beats. |

Errors: Give at least one of `at`, `layer` and `len`.

> **Note:** A fixed length can force an earlier start to fit the scene. If a thing runs to the end, moving it earlier keeps its old length unless you give `len=0`.

```spl alone
film.put i=0 thing={kind:"TEXT",text:"VERSE"}
film.place i=0 id=0 at=4.2 snap=1 len=2
```

```result
song.film.scenes[0].objects[0].at: added 4
song.film.scenes[0].objects[0].len: added 2
```

See also: [`film.move`](cmd-video.md#film-move), [`film.own`](cmd-video.md#film-own), [`film.put`](cmd-video.md#film-put), [`film.rate`](cmd-video.md#film-rate).

## film.put

```text
film.put i=WHOLE [from=MAP] thing=MAP
```

Puts a thing in a scene, over the others of its layer: words, a photo, a clip, a pattern or a solid.

Table: Arguments of film.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `thing` | map | Yes |  |  | The thing: a map with its `kind`, such as `"TEXT"`, and its settings, such as `text` and `layer`. A thing with no `id`, or one in use, gets a new one. |

Changes: the film, or the picture of the scene.

Errors: A thing needs a `kind`. A scene holds 256 things at most.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
say song.film.scenes[0].objects[0].id
```

```result
o1
```

See also: [`film.thingSet`](cmd-video.md#film-thingset), [`film.thingRemove`](cmd-video.md#film-thingremove).

## film.rate

```text
film.rate i=WHOLE id=ANY [from=MAP] [rate=NUMBER] [rev=TRUE] [loop=TEXT] [fit=NUMBER]
```

Sets how fast a clip plays and which way it runs. The clip keeps its place and length in the scene.

Table: Arguments of film.rate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `rate` | number | No |  |  | The speed as a multiple of normal speed, from 1/8 to 8. Use `0.5` for half speed. A negative value also turns on reverse play. A positive value leaves the direction unchanged. |
| `rev` | true or false | No |  |  | `true` plays backwards and `false` plays forwards. If you also give `rate`, `rev` decides the direction. |
| `loop` | string | No |  |  | What happens at the end of the chosen part. `"LOOP"` repeats it, `"PING"` plays it back and forth, `"HOLD"` keeps the last frame and `"ONCE"` hides the clip. |
| `fit` | number | No |  |  | The number of beats for one pass through the chosen part, up to 256. Use `4` for one bar at any tempo. A positive `fit` overrides `rate`. Use `0` to return to `rate`. |

> **Note:** Setting `rate` cancels the fit unless you also give `fit`. A rate of `0` gives normal speed.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.rate i=0 id=0 fit=4 loop="PING"
```

```result
song.film.scenes[0].objects[0].loop: added "PING"
song.film.scenes[0].objects[0].fit: added 4
```

See also: [`film.place`](cmd-video.md#film-place), [`film.put`](cmd-video.md#film-put), [`film.remove`](cmd-video.md#film-remove), [`film.ripple`](cmd-video.md#film-ripple).

## film.remove

```text
film.remove i=WHOLE [from=MAP]
```

Takes scene `i` out of the film.

Table: Arguments of film.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |

Needs: a film that has its own scenes, and more than one. Changes: the film.

Errors: A film keeps one scene at least.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.remove i=0
say song.film.scenes.length
```

```result
1
```

See also: [`film.add`](cmd-video.md#film-add).

## film.ripple

```text
film.ripple i=WHOLE id=ANY [from=MAP] [gap=TRUE]
```

Removes a thing and shifts later things on the same layer earlier by its length. Only those starting at or after its end move. They keep their lengths.

Table: Arguments of film.ripple

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `gap` | true or false | No |  |  | `true` keeps the thing and closes the gap before it. The thing and those that follow move earlier by the length of the gap. The gap starts at the previous end on that layer, or at beat 0 if nothing comes before. |

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:4}
film.put i=0 thing={kind:"TEXT",text:"VERSE",at:8,len:4}
film.ripple i=0 id=1 gap=true
```

```result
song.film.scenes[0].objects[1].at: was 8, now 4
```

See also: [`film.rate`](cmd-video.md#film-rate), [`film.remove`](cmd-video.md#film-remove), [`film.set`](cmd-video.md#film-set), [`film.source`](cmd-video.md#film-source).

## film.set

```text
film.set i=WHOLE [from=MAP] set=MAP
```

Sets what a scene is: its name, its background colour, its colour and how many bars it lasts.

Table: Arguments of film.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `set` | map | Yes |  |  | The settings: `name`, `bg`, `color` and `bars`. `bars` is 1 to 32. |

Changes: the film; for a film that follows the music, the scene or the section's picture.

Errors: A film that follows the music takes its length from the section, so `bars` is refused.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.set i=1 set={bg:"#102030", bars:16}
say song.film.scenes[1].bars
```

```result
16
```

See also: [`film.change`](cmd-video.md#film-change).

## film.source

```text
film.source i=WHOLE id=ANY [from=NUMBER] [to=NUMBER] [slip=NUMBER] [film=MAP]
```

Chooses the part of a film that a clip shows. You can time a movement to a beat without moving either end of the clip.

Table: Arguments of film.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | number | No |  |  | The start in seconds from the beginning of the source film. |
| `to` | number | No |  |  | The end in seconds from the beginning of the source film. A frame that starts at `to` is left out. Use `0` for the end of the film. |
| `slip` | number | No |  |  | Adds this many seconds to the playback position within the chosen part. At normal speed, `0.5` brings the action half a second earlier. |
| `film` | map | No |  |  | A replacement film with its library id in `clip`, its title in `name` and its length in seconds in `secs`. A new film resets the chosen part and the slip. |

Errors: If you give both ends, a positive `to` must be later than `from`.

> **Note:** A clip fitted to beats with `film.rate` ignores `slip` during playback.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.source i=0 id=0 from=2 to=5 slip=0.5
```

```result
song.film.scenes[0].objects[0].from: added 2
song.film.scenes[0].objects[0].to: added 5
song.film.scenes[0].objects[0].skip: added 0.5
```

See also: [`film.ripple`](cmd-video.md#film-ripple), [`film.set`](cmd-video.md#film-set), [`film.split`](cmd-video.md#film-split), [`film.thingDup`](cmd-video.md#film-thingdup).

## film.split

```text
film.split i=WHOLE id=ANY [from=MAP] at=NUMBER [snap=NUMBER]
```

Cuts a thing in two so you can edit each part separately. The second part gets a new id and continues the action at the cut. Later clips stay in place.

Table: Arguments of film.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `at` | number | Yes |  |  | The beat of the cut, counted from 0 at the start of the scene. |
| `snap` | number | No |  |  | The grid spacing in beats. Use `0` for no snapping. The cut goes to the nearest multiple of this value from the start of the scene. Use `4` to cut on a bar line. |

Errors: After snapping, each part must last at least 1/16 of a beat.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.split i=0 id=0 at=4
```

```result
song.film.scenes[0].objects length: was 1, now 2
```

See also: [`film.set`](cmd-video.md#film-set), [`film.source`](cmd-video.md#film-source), [`film.thingDup`](cmd-video.md#film-thingdup), [`film.thingOrder`](cmd-video.md#film-thingorder).

## film.thingDup

```text
film.thingDup i=WHOLE id=ANY [from=MAP]
```

Copies a thing and puts the copy over it, a little to one side, with Copy at the end of its name.

Table: Arguments of film.thingDup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.thingDup i=0 id=0
say song.film.scenes[0].objects[1].name
```

```result
Title Copy
```

See also: [`film.thingRemove`](cmd-video.md#film-thingremove).

## film.thingOrder

```text
film.thingOrder i=WHOLE id=ANY [from=MAP] dir=WHOLE
```

Brings a thing over the others, or puts it behind them. Past the last of its layer, it goes on to the next layer.

Table: Arguments of film.thingOrder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `dir` | whole number | Yes | -1 or 1 |  | 1 brings it forward and -1 puts it back. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.put i=0 thing={kind:"TEXT",name:"Sub",text:"WORLD",layer:0}
film.thingOrder i=0 id=0 dir=1
say song.film.scenes[0].objects[1].name
```

```result
Title
```

See also: [`film.layer`](cmd-video.md#film-layer).

## film.thingRemove

```text
film.thingRemove i=WHOLE id=ANY [from=MAP]
```

Takes a thing out of a scene.

Table: Arguments of film.thingRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.thingRemove i=0 id=0
say len(song.film.scenes[0].objects)
```

```result
0
```

See also: [`film.put`](cmd-video.md#film-put).

## film.thingSet

```text
film.thingSet i=WHOLE id=ANY [from=MAP] set=MAP
```

Sets what a thing is: where it stands at the start and at the end, its colour, blend, text, speed and fades, and the settings of its kind.

Table: Arguments of film.thingSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `set` | map | Yes |  |  | The settings, such as `text`, `color`, `fadeIn`, or `start` and `end` with `x`, `y`, `scale`, `rot` and `opacity`. `start` and `end` change only the fields given. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

Errors: The `id` of a thing cannot be changed.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.thingSet i=0 id=0 set={text:"GOODBYE", fadeIn:2}
say song.film.scenes[0].objects[0].text
```

```result
GOODBYE
```

See also: [`film.thingSwap`](cmd-video.md#film-thingswap).

## film.thingShow

```text
film.thingShow i=WHOLE id=ANY [from=MAP] [on=TRUE]
```

Shows a thing, or hides it.

Table: Arguments of film.thingShow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `on` | true or false | No |  |  | `true` shows, `false` hides. Without it, the command switches to the other. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.thingShow i=0 id=0 on=false
say song.film.scenes[0].objects[0].visible
```

```result
false
```

See also: [`film.layer`](cmd-video.md#film-layer).

## film.thingSwap

```text
film.thingSwap i=WHOLE id=ANY [from=MAP] thing=MAP
```

Puts another thing in the place of one. Where it stands, its colour and how it comes and goes stay.

Table: Arguments of film.thingSwap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `thing` | map | Yes |  |  | The new thing: a map with its `kind` and its settings. |

Needs: a scene with the thing. Changes: the film, or the picture of the scene.

> **Note:** The text, font and speed stay only when the new thing is of the same kind.

```spl alone
film.load film={scenes:[{name:"INTRO",bars:4},{name:"VERSE",bars:8}]}
film.put i=0 thing={kind:"TEXT",name:"Title",text:"HELLO",layer:0}
film.thingSwap i=0 id=0 thing={kind:"RING",name:"Ring"}
say song.film.scenes[0].objects[0].kind
```

```result
RING
```

See also: [`film.thingSet`](cmd-video.md#film-thingset).

## film.trim

```text
film.trim i=WHOLE id=ANY [from=MAP] edge=TEXT to=NUMBER [snap=NUMBER] [ripple=TRUE]
```

Shortens or extends a thing at either end. The action and its keys stay on the same beats. You can pull the edge back to show what you cut.

Table: Arguments of film.trim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, such as `"o1"`, or its place from the back, counted from 0. |
| `from` | map | No |  |  | The film to begin from when the song has none of its own: a map with a list of `scenes`. A film the song has is used in its place. |
| `edge` | string | Yes |  |  | `"IN"` moves the start and `"OUT"` moves the end. |
| `to` | number | Yes |  |  | The new position of the edge in beats from the start of the scene. At least 1/16 of a beat must remain. |
| `snap` | number | No |  |  | The grid spacing in beats. Use `0` for no snapping. Rounds `to` to the nearest multiple of this value from the start of the scene. Use `0.5` for half beats. |
| `ripple` | true or false | No |  |  | With `"OUT"`, `true` shifts things on the same layer that start at or after the old end. They move by the same amount as the end. Otherwise they stay in place. |

> **Note:** Normally the edge stops at its neighbour on the layer. A ripple stops when a later clip of fixed length reaches the scene end. A clip set to run to the end changes length as its start moves.

```spl alone
film.put i=0 thing={kind:"CLIP",clip:"cat",len:8}
film.put i=0 thing={kind:"TEXT",text:"VERSE",at:8,len:4}
film.trim i=0 id=0 edge="OUT" to=6 ripple=true
```

```result
song.film.scenes[0].objects[0].len: was 8, now 6
song.film.scenes[0].objects[1].at: was 8, now 6
```

See also: [`film.thingShow`](cmd-video.md#film-thingshow), [`film.thingSwap`](cmd-video.md#film-thingswap).

## vid.a

```text
vid.a ch=WHOLE value=NUMBER
```

Sets the attack of the layer's envelope: the time from the start of a note to full strength.

Table: Arguments of vid.a

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 120 |  | The time in frames of the video. There are 30 in a second, or 25 with `vid.fps value=1`. |

```spl alone
vid.a ch=1 value=15
```

```result
song.video: added a map
```

See also: [`vid.d`](cmd-video.md#vid-d), [`vid.s`](cmd-video.md#vid-s), [`vid.r`](cmd-video.md#vid-r), [`vid.env`](cmd-video.md#vid-env).

## vid.aa

```text
vid.aa value=WHOLE
```

Sets how much the slanted edges in the picture are smoothed.

Table: Arguments of vid.aa

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 OFF, 1 LOW or 2 HIGH. More smoothing takes more of the time there is for each frame. |

```spl alone
vid.aa value=2
```

```result
song.video: added a map
```

See also: [`vid.screen`](cmd-video.md#vid-screen), [`vid.fps`](cmd-video.md#vid-fps).

## vid.backdrop

```text
vid.backdrop name=TEXT gen=TEXT speed=WHOLE knobs=LIST [seed=WHOLE]
```

Saves a scene drawn by a generator among the scenes of the song. `vid.place` puts it into the sequence.

Table: Arguments of vid.backdrop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name, up to 24 characters. |
| `gen` | string | Yes |  |  | The generator by name, such as "STARS" or "PLASMA". |
| `speed` | whole number | Yes | 0 to 255 |  | How fast it moves. 64 is normal. |
| `knobs` | list | Yes |  |  | The settings of the generator, in the order of `vid.knob`. An empty list keeps them all at their own. |
| `seed` | whole number | No | 1 to 9999 |  | The seed of the colors and shapes. Left out, 1. |

```spl alone
vid.backdrop name="NIGHT SKY" gen="STARS" speed=40 knobs=[]
```

```result
song.video: added a map
```

See also: [`vid.place`](cmd-video.md#vid-place), [`vid.layer`](cmd-video.md#vid-layer), [`vid.capture`](cmd-video.md#vid-capture), [`vid.title`](cmd-video.md#vid-title).

## vid.blend

```text
vid.blend ch=WHOLE value=WHOLE
```

Sets how a layer mixes with the layers behind it.

Table: Arguments of vid.blend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 ADD brightens, 1 MULTIPLY darkens, 2 SCREEN brightens gently, 3 DIFFERENCE inverts, and 4 KEY lets the layer behind show through black. |

```spl alone
vid.blend ch=1 value=2
```

```result
song.video: added a map
```

See also: [`vid.fader`](cmd-video.md#vid-fader), [`paint.key`](cmd-paint.md#paint-key).

## vid.boxAd

```text
vid.boxAd n=WHOLE value=WHOLE
```

Chooses the advertisement that an item plays. The businesses are made up, and the item lasts as long as the advertisement.

Table: Arguments of vid.boxAd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | The advertisement, counted from 0. |

```spl alone
vid.boxKind n=0 value=4
vid.boxAd n=0 value=1
```

The song does not change.

See also: [`vid.boxKind`](cmd-video.md#vid-boxkind).

## vid.boxAdd

```text
vid.boxAdd
```

Adds an item to the end of the playlist: a picture with words over it and music under it. The playlist runs on its own, as the screen in a shop or a lobby does.

Needs: a playlist of fewer than 24 items.

> **Note:** The playlist is kept on this computer and not in the song.

```spl alone
vid.boxAdd
```

The song does not change.

See also: [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxMusic`](cmd-video.md#vid-boxmusic).

## vid.boxBars

```text
vid.boxBars n=WHOLE value=NUMBER
```

Sets how many bars an item lasts, when `vid.boxLen` counts bars.

Table: Arguments of vid.boxBars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | number | Yes | 1 to 128 |  | The length in bars, at the tempo of the item's music. |

```spl alone
vid.boxLen n=0 value=1
vid.boxBars n=0 value=16
```

The song does not change.

See also: [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxSecs`](cmd-video.md#vid-boxsecs).

## vid.boxBg

```text
vid.boxBg n=WHOLE value=WHOLE
```

Chooses the picture of an item.

Table: Arguments of vid.boxBg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | 0 PLASMA, 1 BARS, 2 CYCLE, 3 TUNNEL, 4 STARS, 5 NOISE, 6 CUBE, 7 GRID, 8 SWOOP, 9 GLOBE, 10 FLARE or 11 LASER. Higher numbers copy the scenes of the open song. |

```spl alone
vid.boxBg n=0 value=9
```

The song does not change.

See also: [`vid.boxPre`](cmd-video.md#vid-boxpre), [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.gen`](cmd-video.md#vid-gen).

## vid.boxCrawl

```text
vid.boxCrawl n=WHOLE value=TEXT
```

Sets a line of words that runs along the bottom of the picture while an item shows.

Table: Arguments of vid.boxCrawl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | string | Yes |  |  | The words, up to 120 characters. An empty string shows no line. |

```spl alone
vid.boxCrawl n=0 value="The bar is open until midnight"
```

The song does not change.

See also: [`vid.boxText`](cmd-video.md#vid-boxtext).

## vid.boxDel

```text
vid.boxDel n=WHOLE
```

Deletes an item of the playlist. One item always stays.

Table: Arguments of vid.boxDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |

```spl alone
vid.boxAdd
vid.boxDel n=1
```

The song does not change.

See also: [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxSkip`](cmd-video.md#vid-boxskip).

## vid.boxDup

```text
vid.boxDup n=WHOLE
```

Adds a copy of an item after it.

Table: Arguments of vid.boxDup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |

Needs: a playlist of fewer than 24 items.

```spl alone
vid.boxDup n=0
```

The song does not change.

See also: [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxMove`](cmd-video.md#vid-boxmove).

## vid.boxEvery

```text
vid.boxEvery n=WHOLE value=NUMBER
```

Sets how often an item plays as the playlist goes around.

Table: Arguments of vid.boxEvery

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | number | Yes | 1 to 8 |  | 1 plays it every time, 2 every second time, and so on. |

```spl alone
vid.boxEvery n=0 value=2
```

The song does not change.

See also: [`vid.boxSkip`](cmd-video.md#vid-boxskip).

## vid.boxFont

```text
vid.boxFont n=WHOLE value=WHOLE
```

Chooses the typeface of an item's words.

Table: Arguments of vid.boxFont

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | The place in the list of typefaces that are in the machine, counted from 0. The first four are SANS, WIDE, SERIF and PIXEL. |

```spl alone
vid.boxFont n=0 value=2
```

The song does not change.

See also: [`vid.boxLook`](cmd-video.md#vid-boxlook), [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.cart`](cmd-video.md#vid-cart), [`vid.disk`](cmd-video.md#vid-disk).

## vid.boxKind

```text
vid.boxKind n=WHOLE value=WHOLE
```

Chooses what an item shows over its picture.

Table: Arguments of vid.boxKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | 0 the words from `vid.boxText`, 1 the time, 2 the weather, 3 nothing or 4 a short advertisement. |

```spl alone
vid.boxKind n=0 value=1
```

The song does not change.

See also: [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.boxAd`](cmd-video.md#vid-boxad).

## vid.boxLen

```text
vid.boxLen n=WHOLE value=WHOLE
```

Chooses how the length of an item is counted.

Table: Arguments of vid.boxLen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | 0 in seconds, 1 in bars of its music or 2 for as long as its song. |

```spl alone
vid.boxLen n=0 value=1
```

The song does not change.

See also: [`vid.boxSecs`](cmd-video.md#vid-boxsecs), [`vid.boxBars`](cmd-video.md#vid-boxbars).

## vid.boxLook

```text
vid.boxLook n=WHOLE value=WHOLE
```

Chooses how the letters of an item are finished.

Table: Arguments of vid.boxLook

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | 0 CHROME, 1 AIRBRUSH, 2 NEON or 3 SOLID. |

```spl alone
vid.boxLook n=0 value=2
```

The song does not change.

See also: [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.look`](cmd-video.md#vid-look).

## vid.boxMove

```text
vid.boxMove n=WHOLE d=WHOLE
```

Moves an item one place earlier or later in the playlist.

Table: Arguments of vid.boxMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `d` | whole number | Yes |  |  | Below 0 moves it earlier. 0 or more moves it later. |

Errors: Refused when the item is at that end already.

```spl alone
vid.boxAdd
vid.boxMove n=0 d=1
```

The song does not change.

See also: [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxDup`](cmd-video.md#vid-boxdup).

## vid.boxMusic

```text
vid.boxMusic n=WHOLE value=WHOLE
```

Chooses the music of an item.

Table: Arguments of vid.boxMusic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes |  |  | 0 for the open song. The scenes of the song follow, then a genre for the band to play, and silence comes last. |

```spl alone
vid.boxMusic n=0 value=0
```

The song does not change.

See also: [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxBars`](cmd-video.md#vid-boxbars).

## vid.boxPick

```text
vid.boxPick n=WHOLE
```

Selects an item of the playlist, so that its settings are shown.

Table: Arguments of vid.boxPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |

```spl alone
vid.boxPick n=0
```

The song does not change.

See also: [`vid.boxAdd`](cmd-video.md#vid-boxadd).

## vid.boxPre

```text
vid.boxPre n=WHOLE value=WHOLE
```

Sets the picture of an item to one of its ready-made looks.

Table: Arguments of vid.boxPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes | 0 to 3 |  | The look, counted from 0, as in `vid.preset`. |

```spl alone
vid.boxPre n=0 value=1
```

The song does not change.

See also: [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.preset`](cmd-video.md#vid-preset).

## vid.boxRandom

```text
vid.boxRandom n=WHOLE
```

Gives an item a new picture by chance: another generator with other settings.

Table: Arguments of vid.boxRandom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |

```spl alone
vid.boxRandom n=0
```

The song does not change.

See also: [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxPre`](cmd-video.md#vid-boxpre).

## vid.boxSecs

```text
vid.boxSecs n=WHOLE value=NUMBER
```

Sets how many seconds an item lasts, when `vid.boxLen` counts seconds.

Table: Arguments of vid.boxSecs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | number | Yes | 2 to 600 |  | The time in seconds. |

```spl alone
vid.boxSecs n=0 value=20
```

The song does not change.

See also: [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxBars`](cmd-video.md#vid-boxbars).

## vid.boxSkip

```text
vid.boxSkip n=WHOLE
```

Leaves an item out when the playlist runs, or takes it in again.

Table: Arguments of vid.boxSkip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |

```spl alone
vid.boxSkip n=1
```

The song does not change.

See also: [`vid.boxEvery`](cmd-video.md#vid-boxevery), [`vid.boxDel`](cmd-video.md#vid-boxdel).

## vid.boxText

```text
vid.boxText n=WHOLE value=TEXT
```

Sets the words of an item.

Table: Arguments of vid.boxText

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | string | Yes |  |  | The words, up to 49 characters. A "/" starts the second line. |

```spl alone
vid.boxText n=0 value="DOORS AT EIGHT/LIVE TONIGHT"
```

The song does not change.

See also: [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl), [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.boxKind`](cmd-video.md#vid-boxkind).

## vid.boxWipe

```text
vid.boxWipe n=WHOLE value=WHOLE
```

Chooses the wipe with which an item comes in over the one before.

Table: Arguments of vid.boxWipe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The item of the playlist, counted from 0. |
| `value` | whole number | Yes | 0 to 32 |  | 0 is a cut. 1 to 32 are the wipes 0 to 31 of `vid.cueWipe`. |

```spl alone
vid.boxWipe n=0 value=9
```

The song does not change.

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.wipeTry`](cmd-video.md#vid-wipetry).

## vid.capture

```text
vid.capture ch=WHOLE [name=TEXT]
```

Saves what a layer draws now as a scene of the song, and makes the cues of the layer use that scene. If no cue opens the layer, one is added at bar 0.

Table: Arguments of vid.capture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `name` | string | No |  |  | The name of the scene, up to 24 characters. Left out, the scene is named after its generator. |

Needs: a layer whose generator is not CLIP.

```spl alone
vid.capture ch=1 name="OPENING"
```

```result
song.video: added a map
```

See also: [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.place`](cmd-video.md#vid-place), [`vid.generatorName`](cmd-video.md#vid-generatorname).

## vid.cart

```text
vid.cart
```

Takes out the cartridge with the typefaces 4 to 11, or puts it back. Without it, words in those faces are drawn in SANS.

```spl alone
vid.cart
```

The song does not change.

See also: [`vid.font`](cmd-video.md#vid-font), [`vid.disk`](cmd-video.md#vid-disk).

## vid.clip

```text
vid.clip ch=WHOLE value=WHOLE
```

Chooses the clip slot that a CLIP layer plays.

Table: Arguments of vid.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes | 0 to 7 |  | The slot, counted from 0. |

```spl alone
vid.clipTest slot=1
vid.gen ch=2 value=8
vid.clip ch=2 value=1
```

```result
song.video.channels[2].clip: was 0, now 1
```

See also: [`vid.gen`](cmd-video.md#vid-gen), [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.loopA`](cmd-video.md#vid-loopa).

## vid.clipCat

```text
vid.clipCat slot=WHOLE value=TEXT
```

Writes down the number that the film of a clip has in the catalogue it comes from.

Table: Arguments of vid.clipCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The number as text, up to 24 characters. |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipCat slot=0 value="A-1931-07"
```

```result
song.video.clips[0].cat: added "A-1931-07"
```

See also: [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipYear`](cmd-video.md#vid-clipyear).

## vid.clipDel

```text
vid.clipDel slot=WHOLE
```

Empties a clip slot.

Table: Arguments of vid.clipDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |

```spl alone
vid.clipTest slot=0
vid.clipDel slot=0
```

```result
song.video.clips length: was 1, now 0
```

See also: [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipImport`](cmd-video.md#vid-clipimport).

## vid.clipFill

```text
vid.clipFill slot=WHOLE
```

Opens the film library to choose a film for a clip slot.

Table: Arguments of vid.clipFill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |

```spl alone
vid.clipFill slot=1
```

The song does not change.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libPut`](cmd-video.md#vid-libput).

## vid.clipImport

```text
vid.clipImport slot=WHOLE
```

Asks for a picture or a film file and puts it into a clip slot.

Table: Arguments of vid.clipImport

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |

> **Note:** The browser opens its own window to choose the file.

```spl alone
vid.clipImport slot=1
```

The song does not change.

See also: [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipFill`](cmd-video.md#vid-clipfill), [`vid.clip`](cmd-video.md#vid-clip).

## vid.clipLength

```text
vid.clipLength k=WHOLE value=WHOLE
```

Sets how many bars a scene stays on its layer. It moves the next cue of the layer, or adds a cue that takes the scene out.

Table: Arguments of vid.clipLength

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes |  |  | The length in bars, from 1 up to where the cue after the next one stands. |

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.clipLength k=0 value=4
```

```result
song.video.cues length: was 1, now 2
```

See also: [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.place`](cmd-video.md#vid-place), [`vid.join`](cmd-video.md#vid-join).

## vid.clipLicence

```text
vid.clipLicence slot=WHOLE value=TEXT
```

Writes down who owns the film of a clip and how it may be used.

Table: Arguments of vid.clipLicence

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The licence, up to 40 characters. |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipLicence slot=0 value="Public domain"
```

```result
song.video.clips[0].licence: added "Public domain"
```

See also: [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipYear`](cmd-video.md#vid-clipyear).

## vid.clipName

```text
vid.clipName slot=WHOLE value=TEXT
```

Names the clip in a slot.

Table: Arguments of vid.clipName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals, and an empty name becomes "CLIP". |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipName slot=0 value="INTRO BARS"
```

```result
song.video.clips[0].name: was "TEST CARD", now "INTRO BARS"
```

See also: [`vid.clipNote`](cmd-video.md#vid-clipnote), [`vid.clipTitle`](cmd-video.md#vid-cliptitle).

## vid.clipNote

```text
vid.clipNote slot=WHOLE value=TEXT
```

Writes a note about the clip in a slot.

Table: Arguments of vid.clipNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The note, up to 200 characters. |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipNote slot=0 value="Behind the first verse"
```

```result
song.video.clips[0].note: added "Behind the first verse"
```

See also: [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipTitle`](cmd-video.md#vid-cliptitle).

## vid.clipPick

```text
vid.clipPick slot=WHOLE
```

Selects a clip slot, so that its name, its note and its source are shown.

Table: Arguments of vid.clipPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |

```spl alone
vid.clipPick slot=1
```

The song does not change.

See also: [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipFill`](cmd-video.md#vid-clipfill).

## vid.clipTest

```text
vid.clipTest slot=WHOLE
```

Fills a clip slot with a short film of moving color bars, to try a layer or a cue with.

Table: Arguments of vid.clipTest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |

```spl alone
vid.clipTest slot=0
```

```result
song.video: added a map
```

See also: [`vid.clip`](cmd-video.md#vid-clip), [`vid.clipDel`](cmd-video.md#vid-clipdel), [`vid.place`](cmd-video.md#vid-place).

## vid.clipTitle

```text
vid.clipTitle slot=WHOLE value=TEXT
```

Writes down the film that a clip comes from.

Table: Arguments of vid.clipTitle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The title, up to 60 characters. |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipTitle slot=0 value="Harbor at Dawn"
```

```result
song.video.clips[0].title: added "Harbor at Dawn"
```

See also: [`vid.clipYear`](cmd-video.md#vid-clipyear), [`vid.clipLicence`](cmd-video.md#vid-cliplicence), [`vid.clipCat`](cmd-video.md#vid-clipcat).

## vid.clipYear

```text
vid.clipYear slot=WHOLE value=TEXT
```

Writes down when the film of a clip was made.

Table: Arguments of vid.clipYear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The clip slot, counted from 0. There are eight. |
| `value` | string | Yes |  |  | The year as text, up to 12 characters. |

Needs: a clip in the slot.

```spl alone
vid.clipTest slot=0
vid.clipYear slot=0 value="1931"
```

```result
song.video.clips[0].year: added "1931"
```

See also: [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipLicence`](cmd-video.md#vid-cliplicence).

## vid.cueAdd

```text
vid.cueAdd [bar=WHOLE] [ch=WHOLE] [do=TEXT] [wipe=WHOLE]
```

Adds a cue to the sequence: a moment at which a layer comes in or goes out.

Table: Arguments of vid.cueAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | No |  |  | The bar, counted from 0. Left out, four bars after the last cue, or the next bar while the song plays. |
| `ch` | whole number | No |  |  | The layer, counted from 0. Left out, the layer after the one of the last cue. |
| `do` | string | No |  |  | "CUT IN", "CUT OUT", "WIPE IN" or "WIPE OUT". Left out, "WIPE IN". |
| `wipe` | whole number | No |  |  | The wipe, from 0 to 371, as in `vid.cueWipe`. Left out, 0. |

> **Note:** A cue that brings in a layer whose fader is at 0 raises the fader to 255.

```spl alone
vid.cueAdd bar=4 ch=2 do="WIPE IN" wipe=8
```

```result
song.video: added a map
```

See also: [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.place`](cmd-video.md#vid-place), [`vid.cueWords`](cmd-video.md#vid-cuewords).

## vid.cueBar

```text
vid.cueBar k=WHOLE value=NUMBER
```

Moves a cue to another bar.

Table: Arguments of vid.cueBar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | number | Yes | 0 to 999 |  | The bar, counted from 0. |

> **Note:** The list stays in the order of the bars, so the cue can get another number.

```spl alone
vid.cueAdd bar=4 ch=0 do="CUT IN"
vid.cueBar k=0 value=8
```

```result
song.video.cues[0].bar: was 4, now 8
```

See also: [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueCh`](cmd-video.md#vid-cuech), [`vid.clipLength`](cmd-video.md#vid-cliplength).

## vid.cueBcol

```text
vid.cueBcol k=WHOLE value=WHOLE
```

Sets the color of the band along the edge of a wipe. `vid.cueBorder` sets its width.

Table: Arguments of vid.cueBcol

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes |  |  | 0 WHITE, 1 BLACK, 2 GOLD, 3 RED, 4 CYAN, 5 MAGENTA, 6 GREEN or 7 BLUE. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN" wipe=8
vid.cueBcol k=0 value=2
```

```result
song.video.cues[0].bcol: added 2
```

See also: [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.cueBeats

```text
vid.cueBeats k=WHOLE value=NUMBER
```

Sets how long the wipe of a cue takes.

Table: Arguments of vid.cueBeats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | number | Yes | 1 to 64 |  | The time in beats. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN" wipe=0
vid.cueBeats k=0 value=8
```

```result
song.video.cues[0].beats: was 4, now 8
```

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.cueSoft`](cmd-video.md#vid-cuesoft), [`vid.join`](cmd-video.md#vid-join).

## vid.cueBorder

```text
vid.cueBorder k=WHOLE value=NUMBER
```

Sets how wide the band of color along the edge of a wipe is.

Table: Arguments of vid.cueBorder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | number | Yes | 0 to 32 |  | The width. 0 is no band. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN" wipe=8
vid.cueBorder k=0 value=6
```

```result
song.video.cues[0].border: added 6
```

See also: [`vid.cueBcol`](cmd-video.md#vid-cuebcol), [`vid.cueSoft`](cmd-video.md#vid-cuesoft).

## vid.cueCh

```text
vid.cueCh k=WHOLE value=WHOLE
```

Moves a cue to another layer.

Table: Arguments of vid.cueCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes | 0 to 3 |  | The layer, counted from 0. |

```spl alone
vid.cueAdd bar=4 ch=0 do="CUT IN"
vid.cueCh k=0 value=1
```

```result
song.video.cues[0].ch: was 0, now 1
```

See also: [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.cueDo`](cmd-video.md#vid-cuedo).

## vid.cueDel

```text
vid.cueDel k=WHOLE
```

Deletes a cue.

Table: Arguments of vid.cueDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

```spl alone
vid.cueAdd bar=4 ch=0 do="CUT IN"
vid.cueDel k=0
```

```result
song.video.cues length: was 1, now 0
```

See also: [`vid.cueAdd`](cmd-video.md#vid-cueadd).

## vid.cueDo

```text
vid.cueDo k=WHOLE value=WHOLE
```

Sets what a cue does to its layer.

Table: Arguments of vid.cueDo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes |  |  | 0 CUT IN, 1 CUT OUT, 2 WIPE IN, 3 WIPE OUT or 4 WORDS. WORDS changes the text of the layer. |

```spl alone
vid.cueAdd bar=4 ch=0 do="CUT IN"
vid.cueDo k=0 value=2
```

```result
song.video.cues[0].do: was "CUT IN", now "WIPE IN"
```

See also: [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueText`](cmd-video.md#vid-cuetext), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.cuePlay

```text
vid.cuePlay k=WHOLE
```

Moves the song to the bar before a cue, so that playing shows the cue.

Table: Arguments of vid.cuePlay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

```spl alone
vid.cueAdd bar=4 ch=0 do="CUT IN"
vid.cuePlay k=0
```

The song does not change.

See also: [`vid.scrub`](cmd-video.md#vid-scrub), [`vid.findClip`](cmd-video.md#vid-findclip).

## vid.cueRev

```text
vid.cueRev k=WHOLE
```

Runs the wipe of a cue the other way, or the normal way again. An iris that opens then closes.

Table: Arguments of vid.cueRev

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN" wipe=8
vid.cueRev k=0
```

```result
song.video.cues[0].rev: added 1
```

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.cueSoft

```text
vid.cueSoft k=WHOLE value=NUMBER
```

Sets how soft the edge of a wipe is.

Table: Arguments of vid.cueSoft

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | number | Yes | 0 to 64 |  | 0 is a hard line and 64 is the softest. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN" wipe=0
vid.cueSoft k=0 value=24
```

```result
song.video.cues[0].soft: added 24
```

See also: [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.cueText

```text
vid.cueText k=WHOLE value=TEXT
```

Changes the words that a WORDS cue shows.

Table: Arguments of vid.cueText

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | string | Yes |  |  | The words, up to 49 characters. A "/" starts the second line. An empty string goes back to the first words of the layer. |

Needs: a cue from `vid.cueWords`.

```spl alone
vid.cueWords bar=8 ch=0 value="CHORUS"
vid.cueText k=0 value="CHORUS/ONE MORE TIME"
```

```result
song.video.cues[0].text: was "CHORUS", now "CHORUS/ONE MORE TIME"
```

See also: [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.text`](cmd-video.md#vid-text).

## vid.cueWipe

```text
vid.cueWipe k=WHOLE value=WHOLE
```

Chooses the pattern of the wipe that a cue uses.

Table: Arguments of vid.cueWipe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes | -2 to 371 |  | 0 LEFT, 1 RIGHT, 2 DOWN, 3 UP, 4 and 5 diagonal, 6 BOX OUT, 7 BOX IN, 8 IRIS OUT, 9 IRIS IN, 10 DIAMOND OUT, 20 DISSOLVE, and so on. -2 is the wipe design of the layer. |

> **Note:** `vid.wipeSheet` shows all of them.

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN"
vid.cueWipe k=0 value=8
```

```result
song.video.cues[0].wipe: was 0, now 8
```

See also: [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.wipeTry`](cmd-video.md#vid-wipetry), [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.wprog`](cmd-video.md#vid-wprog).

## vid.cueWords

```text
vid.cueWords [bar=WHOLE] [ch=WHOLE] [value=TEXT]
```

Changes the text of a WORDS layer from a bar on.

Table: Arguments of vid.cueWords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | No |  |  | The bar, counted from 0. Left out, four bars after the last cue of this kind, or bar 0. |
| `ch` | whole number | No |  |  | The layer, counted from 0. Left out, a layer that shows words. |
| `value` | string | No |  |  | The words, up to 49 characters. A "/" starts the second line. Left out, "TITLE" and a number. |

> **Note:** A cue of this kind at the same bar and layer is replaced.

```spl alone
vid.cueWords bar=8 ch=0 value="CHORUS"
```

```result
song.video: added a map
```

See also: [`vid.cueText`](cmd-video.md#vid-cuetext), [`vid.text`](cmd-video.md#vid-text), [`vid.title`](cmd-video.md#vid-title).

## vid.d

```text
vid.d ch=WHOLE value=NUMBER
```

Sets the decay of the layer's envelope: the time from full strength to the sustain level.

Table: Arguments of vid.d

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 120 |  | The time in frames of the video. |

```spl alone
vid.d ch=1 value=20
```

```result
song.video: added a map
```

See also: [`vid.a`](cmd-video.md#vid-a), [`vid.s`](cmd-video.md#vid-s), [`vid.r`](cmd-video.md#vid-r), [`vid.env`](cmd-video.md#vid-env).

## vid.depth

```text
vid.depth value=NUMBER
```

Sets how much brighter `vid.pulse` makes the picture on the beat.

Table: Arguments of vid.depth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 64 |  | The amount. 64 lifts the picture by a quarter, which is the most. |

```spl alone
vid.pulse value=3
vid.depth value=24
```

```result
song.video.master.depth: was 32, now 24
```

See also: [`vid.pulse`](cmd-video.md#vid-pulse).

## vid.disk

```text
vid.disk
```

Puts in the disk with the typefaces 12 to 19, or takes it out. Without it, words in those faces are drawn in SANS.

```spl alone
vid.disk
```

The song does not change.

See also: [`vid.font`](cmd-video.md#vid-font), [`vid.cart`](cmd-video.md#vid-cart).

## vid.echo

```text
vid.echo value=NUMBER
```

Holds a picture from time to time and mixes it over the moving one, so that the picture stutters.

Table: Arguments of vid.echo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 60 |  | The time between held pictures in frames. 0 turns it off. |

Needs: the normal size of picture. The wide size uses the memory that the held picture needs.

```spl alone
vid.echo value=12
```

```result
song.video: added a map
```

See also: [`vid.echoMix`](cmd-video.md#vid-echomix), [`vid.trails`](cmd-video.md#vid-trails), [`vid.wide`](cmd-video.md#vid-wide).

## vid.echoMix

```text
vid.echoMix value=NUMBER
```

Sets how strongly the held picture from `vid.echo` shows.

Table: Arguments of vid.echoMix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 255 |  | 128 is half. |

```spl alone
vid.echo value=12
vid.echoMix value=200
```

```result
song.video.master.echoMix: was 128, now 200
```

See also: [`vid.echo`](cmd-video.md#vid-echo), [`vid.trails`](cmd-video.md#vid-trails).

## vid.env

```text
vid.env ch=WHOLE
```

Lets notes shape how strongly a layer shows, or stops that. With it on, the layer shows only while the notes and the envelope let it.

Table: Arguments of vid.env

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

Needs: a track chosen with `vid.from`.

```spl alone
vid.from ch=1 value=1
vid.env ch=1
```

```result
song.video: added a map
```

See also: [`vid.from`](cmd-video.md#vid-from), [`vid.trig`](cmd-video.md#vid-trig), [`vid.a`](cmd-video.md#vid-a), [`vid.level`](cmd-video.md#vid-level).

## vid.eye

```text
vid.eye ch=WHOLE value=NUMBER
```

Sets how far the viewer is from a layer. It shows when the layer is tilted or turned.

Table: Arguments of vid.eye

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 64 to 1024 |  | The distance. A near viewer sees a stronger perspective. |

```spl alone
vid.rotY ch=0 value=40
vid.eye ch=0 value=96
```

```result
song.video.channels[0].eye: was 256, now 96
```

See also: [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotY`](cmd-video.md#vid-roty), [`paint.move.eye`](cmd-paint.md#paint-move-eye).

## vid.fader

```text
vid.fader ch=WHOLE value=NUMBER
```

Sets how strongly a layer shows over the layers behind it.

Table: Arguments of vid.fader

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 255 |  | 255 is full strength and 0 hides the layer. |

```spl alone
vid.fader ch=1 value=140
```

```result
song.video: added a map
```

See also: [`vid.visible`](cmd-video.md#vid-visible), [`vid.mute`](cmd-video.md#vid-mute), [`vid.blend`](cmd-video.md#vid-blend).

## vid.findClip

```text
vid.findClip k=WHOLE ch=WHOLE
```

Opens the sequence at a cue and selects it.

Table: Arguments of vid.findClip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0. -1 is the picture the layer opens with. |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.place ch=1 bar=4 backdrop="SUNRISE"
vid.findClip k=0 ch=1
```

The song does not change.

See also: [`vid.timeZoom`](cmd-video.md#vid-timezoom).

## vid.font

```text
vid.font ch=WHOLE value=WHOLE
```

Chooses the typeface of a WORDS layer.

Table: Arguments of vid.font

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 SANS, 1 WIDE, 2 SERIF, 3 PIXEL, 4 NEWS, 5 ROUND, 6 SCRIPT, 7 TECHNO, 8 SLAB, 9 TERMINAL, 10 SPORT, 11 STENCIL, 12 BLOCK, 13 DOTS, 14 OUTLINE, 15 STRIPES, 16 SLANT, 17 SHADOW, 18 BUBBLE or 19 TALL. |

> **Note:** 4 to 11 need the type cartridge in, and 12 to 19 need the faces disk in. Without them the words are drawn in SANS.

```spl alone
vid.font ch=0 value=2
```

```result
song.video: added a map
```

See also: [`vid.look`](cmd-video.md#vid-look), [`vid.text`](cmd-video.md#vid-text), [`vid.cart`](cmd-video.md#vid-cart), [`vid.disk`](cmd-video.md#vid-disk).

## vid.fps

```text
vid.fps value=WHOLE
```

Sets how many frames the video draws in a second.

Table: Arguments of vid.fps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 for 30, or 1 for 25. Fewer frames leave more time to draw each one. |

```spl alone
vid.fps value=1
```

```result
song.video: added a map
```

See also: [`vid.wide`](cmd-video.md#vid-wide), [`vid.aa`](cmd-video.md#vid-aa).

## vid.from

```text
vid.from ch=WHOLE value=WHOLE
```

Chooses the track whose notes and loudness drive a layer.

Table: Arguments of vid.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 for no track, 1 for track 0, 2 for track 1, and so on. |

```spl alone
vid.from ch=1 value=1
```

```result
song.tracks[0].vid: added 2
```

See also: [`vid.env`](cmd-video.md#vid-env), [`vid.level`](cmd-video.md#vid-level), [`vid.trig`](cmd-video.md#vid-trig).

## vid.full

```text
vid.full
```

Fills the window with the picture, or goes back. The Escape key also goes back.

```spl alone
vid.full
```

The song does not change.

See also: [`vid.fullOff`](cmd-video.md#vid-fulloff).

## vid.fullOff

```text
vid.fullOff
```

Goes back from the full picture to the page.

Needs: the picture filling the window.

```spl alone
vid.full
vid.fullOff
```

The song does not change.

See also: [`vid.full`](cmd-video.md#vid-full).

## vid.fx

```text
vid.fx ch=WHOLE value=WHOLE
```

Puts a picture effect from the design page on a layer, or takes it off.

Table: Arguments of vid.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 for none, 1 for the first effect design of the song, 2 for the second, and so on. |

Needs: a design that changes a picture, made on the design page.

```spl alone
design.open tool=1 value=13
vid.fx ch=1 value=1
```

```result
song.video: added a map
```

See also: [`vid.prog`](cmd-video.md#vid-prog), [`vid.wprog`](cmd-video.md#vid-wprog), [`design.open`](cmd-design.md#design-open).

## vid.gen

```text
vid.gen ch=WHOLE value=WHOLE
```

Chooses the generator that draws a layer when no cue has given it a scene.

Table: Arguments of vid.gen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 BARS, 1 PLASMA, 2 CYCLE, 3 TUNNEL, 4 STARS, 5 NOISE, 6 CUBE, 7 WORDS, 8 CLIP, 9 GRID, 10 SWOOP, 11 GLOBE, 12 FLARE, 13 LASER or 14 USER. USER draws a picture design of the song. |

```spl alone
vid.gen ch=1 value=4
```

```result
song.video: added a map
```

See also: [`vid.preset`](cmd-video.md#vid-preset), [`vid.knob`](cmd-video.md#vid-knob), [`vid.clip`](cmd-video.md#vid-clip), [`vid.prog`](cmd-video.md#vid-prog).

## vid.generatorName

```text
vid.generatorName generator=WHOLE value=TEXT
```

Renames a saved scene, everywhere it appears.

Table: Arguments of vid.generatorName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `generator` | whole number | Yes |  |  | The scene, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals. |

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.generatorName generator=0 value="HARBOR"
```

```result
song.video.generators[0].name: was "WAVES", now "HARBOR"
```

See also: [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.capture`](cmd-video.md#vid-capture).

## vid.independent

```text
vid.independent k=WHOLE
```

Gives a cue its own copy of its scene. A change to the scene then stays with this cue and leaves the other cues alone.

Table: Arguments of vid.independent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

Needs: a cue that brings in a scene.

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.place ch=0 bar=4 generator=0
vid.independent k=1
```

```result
song.video.cues[1].generator: was 0, now 1
song.video.generators length: was 1, now 2
```

See also: [`vid.saveVariation`](cmd-video.md#vid-savevariation), [`vid.place`](cmd-video.md#vid-place).

## vid.join

```text
vid.join k=WHOLE value=WHOLE [beats=WHOLE]
```

Sets how a scene follows the scene before it on the same layer.

Table: Arguments of vid.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |
| `value` | whole number | Yes |  |  | 0 CUT, 1 DISSOLVE or 2 WIPE. |
| `beats` | whole number | No |  |  | How long the change takes, in beats. Left out, the time the cue has already. |

Needs: a scene that ends on the same layer where this one starts.

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.place ch=0 bar=2 backdrop="SUNRISE"
vid.join k=1 value=1 beats=4
```

```result
song.video.cues[1].join: added 1
```

See also: [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.place`](cmd-video.md#vid-place).

## vid.kara

```text
vid.kara
```

Shows the words that a track sings over the picture, each syllable lit as it is sung, or hides them. When no singer is chosen it takes the first track with sung words.

```spl alone
vid.kara
```

```result
song.video: added a map
```

See also: [`vid.karaFrom`](cmd-video.md#vid-karafrom), [`vid.karaBars`](cmd-video.md#vid-karabars), [`vid.karaSing`](cmd-video.md#vid-karasing).

## vid.karaBars

```text
vid.karaBars
```

Shows the notes of the singer as bars above the words, higher for a higher note, or hides them.

```spl alone
vid.karaBars
```

```result
song.video: added a map
```

See also: [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaSing`](cmd-video.md#vid-karasing).

## vid.karaFrom

```text
vid.karaFrom value=WHOLE
```

Chooses the track whose words are shown.

Table: Arguments of vid.karaFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 for none, 1 for track 0, 2 for track 1, and so on. |

```spl alone
vid.karaFrom value=1
```

```result
song.video: added a map
```

See also: [`vid.kara`](cmd-video.md#vid-kara).

## vid.karaSing

```text
vid.karaSing
```

Listens to the microphone and draws the sung pitch as a line on the note bars, with a score. A second use stops it.

Needs: the words shown with `vid.kara`, and a microphone the browser may use.

This command has no example here. It needs a microphone, and the machine that made this page has none.

See also: [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaBars`](cmd-video.md#vid-karabars).

## vid.knob

```text
vid.knob ch=WHOLE j=WHOLE value=NUMBER
```

Sets one of the settings that belong to the generator of a layer. Each generator has its own list.

Table: Arguments of vid.knob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `j` | whole number | Yes |  |  | The setting, counted from 0 in the order of the generator settings. For PLASMA they are 0 waves, 1 scale, 2 swirl, 3 palette and 4 lava. For STARS they are 0 count, 1 depth speed, 2 warp, 3 colors, 4 size and 5 jump. |
| `value` | number | Yes |  |  | The setting. 0 leaves most of them at the generator's own. Choices are counted from 0. The top differs from setting to setting. |

Errors: Refused when the generator has no such setting. A number past the top is taken as the top.

```spl alone
vid.knob ch=1 j=2 value=120
```

```result
song.video: added a map
```

See also: [`vid.preset`](cmd-video.md#vid-preset), [`vid.random`](cmd-video.md#vid-random), [`vid.source`](cmd-video.md#vid-source).

## vid.layer

```text
vid.layer ch=WHOLE [slot=WHOLE] [generator=WHOLE]
```

Sets what a layer shows when no cue changes it, from a saved scene or a slot. The layer takes a copy, so later changes to it leave the scene alone.

Table: Arguments of vid.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `slot` | whole number | No |  |  | A clip, a painting or a motion scene, by its slot. |
| `generator` | whole number | No |  |  | A saved scene of the song, counted from 0. |

> **Note:** Give either `slot` or `generator`.

```spl alone
vid.backdrop name="NIGHT SKY" gen="STARS" speed=40 knobs=[]
vid.layer ch=2 generator=0
```

```result
song.video.channels[2].gen: was "CYCLE", now "STARS"
song.video.channels[2].seed: was 3, now 1
song.video.channels[2].speed: was 64, now 40
song.video.channels[2].fader: was 0, now 255
```

See also: [`vid.place`](cmd-video.md#vid-place), [`vid.gen`](cmd-video.md#vid-gen), [`vid.capture`](cmd-video.md#vid-capture).

## vid.level

```text
vid.level ch=WHOLE
```

Lets the loudness of a track set how strongly a layer shows, or stops that.

Table: Arguments of vid.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

Needs: a track chosen with `vid.from`.

```spl alone
vid.from ch=1 value=1
vid.level ch=1
```

```result
song.video: added a map
```

See also: [`vid.from`](cmd-video.md#vid-from), [`vid.env`](cmd-video.md#vid-env).

## vid.libCat

```text
vid.libCat k=WHOLE value=TEXT
```

Changes the catalogue number that the library gives for a film. The number is kept on this computer and not in the song.

Table: Arguments of vid.libCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The number as text, up to 24 characters. It turns into capitals. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libTitle`](cmd-video.md#vid-libtitle).

## vid.libKind

```text
vid.libKind value=WHOLE
```

Chooses what the library shows.

Table: Arguments of vid.libKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 films or 1 photos. |

```spl alone
vid.libKind value=1
```

The song does not change.

See also: [`vid.libOpen`](cmd-video.md#vid-libopen), [`vid.photoCat`](cmd-video.md#vid-photocat).

## vid.libLen

```text
vid.libLen value=WHOLE
```

Sets how many frames of a film the library brings into a slot.

Table: Arguments of vid.libLen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 as many as there is room for, 1 for 8 frames, 2 for 16, 3 for 32 or 4 for 64. |

```spl alone
vid.libLen value=2
```

The song does not change.

See also: [`vid.libPut`](cmd-video.md#vid-libput), [`vid.libPick`](cmd-video.md#vid-libpick).

## vid.libLicence

```text
vid.libLicence k=WHOLE value=TEXT
```

Changes what the library says about who owns a film and how it may be used. The text is kept on this computer and not in the song.

Table: Arguments of vid.libLicence

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The licence, up to 40 characters. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.clipLicence`](cmd-video.md#vid-cliplicence).

## vid.libName

```text
vid.libName k=WHOLE value=TEXT
```

Renames a film of the library. The name is kept on this computer and not in the song.

Table: Arguments of vid.libName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libNote`](cmd-video.md#vid-libnote).

## vid.libNote

```text
vid.libNote k=WHOLE value=TEXT
```

Writes a note about a film of the library. The note is kept on this computer and not in the song.

Table: Arguments of vid.libNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The note, up to 200 characters. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libName`](cmd-video.md#vid-libname).

## vid.libOpen

```text
vid.libOpen value=WHOLE
```

Opens the library of films and photos.

Table: Arguments of vid.libOpen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 films or 1 photos. |

```spl alone
vid.libOpen value=1
```

The song does not change.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.photoPick`](cmd-video.md#vid-photopick).

## vid.libPick

```text
vid.libPick k=WHOLE
```

Selects a film of the library, so that its note and its source are shown.

Table: Arguments of vid.libPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |

```spl alone
vid.libPick k=2
```

The song does not change.

See also: [`vid.libPut`](cmd-video.md#vid-libput), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.libOpen`](cmd-video.md#vid-libopen).

## vid.libPut

```text
vid.libPut
```

Puts the selected film of the library into a clip slot, with its note and its source. It goes into the slot that was picked, or into the first empty one.

Needs: the film library loaded.

> **Note:** The film is fetched, so it stands in the slot a moment later.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libLen`](cmd-video.md#vid-liblen), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.clip`](cmd-video.md#vid-clip).

## vid.libSlot

```text
vid.libSlot value=WHOLE
```

Chooses the clip slot that films, icons and photos from the library go into.

Table: Arguments of vid.libSlot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 7 |  | The slot, counted from 0. |

```spl alone
vid.libSlot value=2
```

The song does not change.

See also: [`vid.libPut`](cmd-video.md#vid-libput), [`vid.photoPut`](cmd-video.md#vid-photoput).

## vid.libTitle

```text
vid.libTitle k=WHOLE value=TEXT
```

Changes the title of the film that a library clip comes from. The title is kept on this computer and not in the song.

Table: Arguments of vid.libTitle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The title, up to 60 characters. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libYear`](cmd-video.md#vid-libyear).

## vid.libYear

```text
vid.libYear k=WHOLE value=TEXT
```

Changes the year that the library gives for a film. The year is kept on this computer and not in the song.

Table: Arguments of vid.libYear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The film, counted from 0. |
| `value` | string | Yes |  |  | The year as text, up to 12 characters. |

Needs: the film library loaded.

This command has no example here. The film library loads a moment after a script first asks for it, and the command is refused until then.

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libTitle`](cmd-video.md#vid-libtitle).

## vid.look

```text
vid.look ch=WHOLE value=WHOLE
```

Chooses how the letters of a WORDS layer are finished.

Table: Arguments of vid.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 CHROME, 1 AIRBRUSH, 2 NEON or 3 SOLID. |

```spl alone
vid.look ch=0 value=2
```

```result
song.video: added a map
```

See also: [`vid.font`](cmd-video.md#vid-font), [`vid.text`](cmd-video.md#vid-text).

## vid.loopA

```text
vid.loopA ch=WHOLE value=NUMBER
```

Sets the frame at which the loop of a clip starts.

Table: Arguments of vid.loopA

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 63 |  | The frame, counted from 0. |

> **Note:** It counts on a layer whose generator is CLIP.

```spl alone
vid.loopA ch=2 value=8
```

```result
song.video: added a map
```

See also: [`vid.loopB`](cmd-video.md#vid-loopb), [`vid.ping`](cmd-video.md#vid-ping), [`vid.clip`](cmd-video.md#vid-clip).

## vid.loopB

```text
vid.loopB ch=WHOLE value=NUMBER
```

Sets the frame at which the loop of a clip ends.

Table: Arguments of vid.loopB

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 64 |  | The frame. 0 is the end of the clip. |

> **Note:** It counts on a layer whose generator is CLIP.

```spl alone
vid.loopB ch=2 value=24
```

```result
song.video: added a map
```

See also: [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.ping`](cmd-video.md#vid-ping), [`vid.clip`](cmd-video.md#vid-clip).

## vid.mangle

```text
vid.mangle [k=WHOLE] [value=WHOLE] [reset=WHOLE] [stride=WHOLE] [alternate=WHOLE] [flip=WHOLE] [rate=WHOLE] [offset=WHOLE] [repeat=WHOLE] [reverse=WHOLE] [hold=WHOLE] [mirror=WHOLE] [crop=WHOLE] [cycle=WHOLE] [bypass=WHOLE]
```

Changes how a scene plays at one cue, without changing the scene. It can run at another speed, repeat, stand still, play backward, or be mirrored and cropped.

Table: Arguments of vid.mangle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  | The cue. Left out, the selected cue. |
| `value` | whole number | No |  |  | A ready-made change, from 1 to 23: 1 half speed, 3 double speed, 4 reverse, 9 hold, 11 mirror, 12 crop, 13 cycle the colors, 14 backspin, 16 bounce. 0 takes the change away. |
| `reset` | whole number | No |  |  | 1 takes every change away. |
| `stride` | whole number | No | -256 to 256 |  | How far the scene moves for each step of the song. 1 is normal, 2 is double and -1 is backward. |
| `alternate` | whole number | No |  |  | 1 plays forward and then backward in turn. |
| `flip` | whole number | No |  |  | 1 turns the direction around. |
| `rate` | whole number | No | 25 to 400 |  | The speed in percent. |
| `offset` | whole number | No | 0 to 255 |  | How far into the scene it starts, in sixteenth notes. |
| `repeat` | whole number | No | 0 to 256 |  | The length of the part that repeats, in sixteenth notes. 0 repeats nothing. |
| `reverse` | whole number | No |  |  | 1 plays each repeat backward. |
| `hold` | whole number | No |  |  | The time that each picture stands still, in sixteenth notes. |
| `mirror` | whole number | No |  |  | 1 mirrors the picture from left to right. |
| `crop` | whole number | No | 100 to 400 |  | How far the picture is enlarged, in percent. |
| `cycle` | whole number | No | 0 to 64 |  | How many colors the palette moves in a beat. |
| `bypass` | whole number | No |  |  | 1 keeps the settings and plays the scene without them. |

Needs: a cue that brings in a scene or a clip.

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.mangle k=0 rate=50 mirror=1
```

```result
song.video.cues[0].mangle: added a map
```

See also: [`vid.saveVariation`](cmd-video.md#vid-savevariation), [`vid.independent`](cmd-video.md#vid-independent).

## vid.mute

```text
vid.mute ch=WHOLE
```

Hides a layer and keeps its fader where it is, or shows it again.

Table: Arguments of vid.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.mute ch=1
```

```result
song.video: added a map
```

See also: [`vid.solo`](cmd-video.md#vid-solo), [`vid.visible`](cmd-video.md#vid-visible), [`vid.fader`](cmd-video.md#vid-fader).

## vid.photoCat

```text
vid.photoCat value=WHOLE
```

Chooses which group of photos the library shows.

Table: Arguments of vid.photoCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The group, counted from 0. |

```spl alone
vid.photoCat value=1
```

The song does not change.

See also: [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.libOpen`](cmd-video.md#vid-libopen).

## vid.photoPaint

```text
vid.photoPaint
```

Opens the selected photo on the paint page, where its colors can be changed. `paint.photo.keep` stores it in the slot.

Needs: the photos loaded.

This command has no example here. The photos load a moment after a script first asks for them, and the command is refused until then.

See also: [`vid.photoPick`](cmd-video.md#vid-photopick), [`paint.photo.set`](cmd-paint.md#paint-photo-set), [`paint.photo.keep`](cmd-paint.md#paint-photo-keep).

## vid.photoPick

```text
vid.photoPick k=WHOLE
```

Selects a photo of the library, so that its card is shown.

Table: Arguments of vid.photoPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The photo, counted from 0 across all groups. |

```spl alone
vid.photoPick k=3
```

The song does not change.

See also: [`vid.photoPut`](cmd-video.md#vid-photoput), [`vid.photoPaint`](cmd-video.md#vid-photopaint).

## vid.photoPut

```text
vid.photoPut
```

Puts the selected photo into the clip slot from `vid.libSlot`, with its card.

Needs: the photos loaded.

This command has no example here. The photos load a moment after a script first asks for them, and the command is refused until then.

See also: [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.photoPaint`](cmd-video.md#vid-photopaint).

## vid.ping

```text
vid.ping ch=WHOLE
```

Makes the loop of a clip run forward and then backward, or forward only.

Table: Arguments of vid.ping

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

> **Note:** It counts on a layer whose generator is CLIP.

```spl alone
vid.ping ch=2
```

```result
song.video: added a map
```

See also: [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.loopB`](cmd-video.md#vid-loopb).

## vid.place

```text
vid.place [backdrop=TEXT] ch=WHOLE bar=WHOLE [slot=WHOLE] [generator=WHOLE]
```

Puts a scene or a clip on a layer from a bar on.

Table: Arguments of vid.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `backdrop` | string | No |  |  | A ready-made scene: "THE NEWS", "SUNRISE", "SNOWFALL", "SUNSET DRIVE", "WAVES", "LAVA LAMP", "TEST CARD", "WORN TAPE", "HYPNO SPIRAL", "DIAMOND", "FLOWER", "STADIUM" or "NIGHT ORBIT". |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `bar` | whole number | Yes |  |  | The bar, counted from 0. |
| `slot` | whole number | No |  |  | A clip, a painting or a motion scene, by its slot. -1 is the layer's own picture. |
| `generator` | whole number | No |  |  | A saved scene of the song, counted from 0. |

> **Note:** Give one of `backdrop`, `slot` and `generator`.

> **Note:** A ready-made scene is saved among the scenes of the song. The first scene on a layer whose fader is at 0 raises the fader to 255.

```spl alone
vid.place ch=1 bar=4 backdrop="SUNRISE"
```

```result
song.video: added a map
```

See also: [`vid.clipLength`](cmd-video.md#vid-cliplength), [`vid.join`](cmd-video.md#vid-join), [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.layer`](cmd-video.md#vid-layer).

## vid.preset

```text
vid.preset ch=WHOLE k=WHOLE
```

Sets the generator of a layer to one of its ready-made looks. Its settings and its speed change.

Table: Arguments of vid.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `k` | whole number | Yes |  |  | The look, counted from 0. PLASMA has 0 OWN, 1 LAVA LAMP, 2 ACID and 3 MIAMI. WORDS has 0 POP, 1 CREDITS, 2 TELETYPE, 3 LOWER THIRD, 4 NEWS, 5 SPORTS, 6 IDENT and 7 LATE SHOW. The others have four. |

```spl alone
vid.preset ch=1 k=1
```

```result
song.video: added a map
```

See also: [`vid.knob`](cmd-video.md#vid-knob), [`vid.random`](cmd-video.md#vid-random), [`vid.gen`](cmd-video.md#vid-gen).

## vid.prog

```text
vid.prog ch=WHOLE value=WHOLE
```

Chooses which picture design of the song a USER layer draws.

Table: Arguments of vid.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | The design, counted from 0 among the designs that draw a picture. |

Needs: a picture design in the song.

```spl alone
design.open tool=1 value=0
vid.gen ch=0 value=14
vid.prog ch=0 value=0
```

```result
song.video.channels[0].prog: was -1, now 0
```

See also: [`vid.gen`](cmd-video.md#vid-gen), [`vid.fx`](cmd-video.md#vid-fx), [`design.open`](cmd-design.md#design-open).

## vid.pulse

```text
vid.pulse value=WHOLE
```

Makes the whole picture a little brighter in time with the song.

Table: Arguments of vid.pulse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 OFF, 1 every bar, 2 every two beats or 3 every beat. |

> **Note:** The change is a soft swell, never a flash, and there are three in a second at most.

```spl alone
vid.pulse value=3
```

```result
song.video: added a map
```

See also: [`vid.depth`](cmd-video.md#vid-depth).

## vid.r

```text
vid.r ch=WHOLE value=NUMBER
```

Sets the release of the layer's envelope: the time from the end of a note until the layer is gone.

Table: Arguments of vid.r

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 120 |  | The time in frames of the video. |

```spl alone
vid.r ch=1 value=30
```

```result
song.video: added a map
```

See also: [`vid.a`](cmd-video.md#vid-a), [`vid.d`](cmd-video.md#vid-d), [`vid.s`](cmd-video.md#vid-s), [`vid.env`](cmd-video.md#vid-env).

## vid.random

```text
vid.random ch=WHOLE
```

Gives the generator of a layer new settings and a new seed by chance.

Table: Arguments of vid.random

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.random ch=1
```

```result
song.video: added a map
```

See also: [`vid.seed`](cmd-video.md#vid-seed), [`vid.preset`](cmd-video.md#vid-preset), [`vid.knob`](cmd-video.md#vid-knob).

## vid.render

```text
vid.render
```

Makes a film file of the whole song with its picture. A second use stops it.

> **Note:** The browser puts the file in its folder of downloads.

```spl alone
vid.render
```

The song does not change.

See also: [`vid.social`](cmd-video.md#vid-social).

## vid.rotX

```text
vid.rotX ch=WHOLE value=NUMBER
```

Tilts a layer toward the viewer or away, around a line across the screen.

Table: Arguments of vid.rotX

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | -360 to 360 |  | The angle in degrees. |

```spl alone
vid.rotX ch=0 value=45
```

```result
song.video: added a map
```

See also: [`vid.rotY`](cmd-video.md#vid-roty), [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.eye`](cmd-video.md#vid-eye).

## vid.rotY

```text
vid.rotY ch=WHOLE value=NUMBER
```

Turns a layer to the left or the right like a door, around an upright line.

Table: Arguments of vid.rotY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | -360 to 360 |  | The angle in degrees. |

```spl alone
vid.rotY ch=0 value=-30
```

```result
song.video: added a map
```

See also: [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.eye`](cmd-video.md#vid-eye).

## vid.rotZ

```text
vid.rotZ ch=WHOLE value=NUMBER
```

Turns a layer on the screen like a wheel.

Table: Arguments of vid.rotZ

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | -360 to 360 |  | The angle in degrees. |

```spl alone
vid.rotZ ch=0 value=10
```

```result
song.video: added a map
```

See also: [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotY`](cmd-video.md#vid-roty), [`motion.home`](cmd-motion.md#motion-home).

## vid.s

```text
vid.s ch=WHOLE value=NUMBER
```

Sets the sustain of the layer's envelope: how strongly the layer shows while a note is held.

Table: Arguments of vid.s

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 255 |  | 255 is full strength. |

```spl alone
vid.s ch=1 value=120
```

```result
song.video: added a map
```

See also: [`vid.a`](cmd-video.md#vid-a), [`vid.d`](cmd-video.md#vid-d), [`vid.r`](cmd-video.md#vid-r), [`vid.env`](cmd-video.md#vid-env).

## vid.saveVariation

```text
vid.saveVariation k=WHOLE
```

Saves the scene of a cue, with the changes from `vid.mangle`, as a new scene. The cue then plays the new scene and holds no changes of its own.

Table: Arguments of vid.saveVariation

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

Needs: a cue with changes from `vid.mangle` that are not bypassed.

```spl alone
vid.place ch=0 bar=0 backdrop="WAVES"
vid.mangle k=0 value=1
vid.saveVariation k=0
```

```result
song.video.cues[0].generator: was 0, now 1
song.video.cues[0].mangle: removed
song.video.generators length: was 1, now 2
```

See also: [`vid.mangle`](cmd-video.md#vid-mangle), [`vid.independent`](cmd-video.md#vid-independent).

## vid.scan

```text
vid.scan value=NUMBER
```

Darkens every second line of the picture, as a television tube shows it.

Table: Arguments of vid.scan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 255 |  | 0 is off and 255 is darkest. |

```spl alone
vid.scan value=80
```

```result
song.video: added a map
```

See also: [`vid.screen`](cmd-video.md#vid-screen), [`vid.aa`](cmd-video.md#vid-aa).

## vid.screen

```text
vid.screen value=WHOLE
```

Chooses how the pixels of the picture are drawn on the screen.

Table: Arguments of vid.screen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 SHARP squares, 1 SOFT edges or 2 TV, with the lines of a tube. |

```spl alone
vid.screen value=2
```

```result
song.video: added a map
```

See also: [`vid.scan`](cmd-video.md#vid-scan), [`vid.aa`](cmd-video.md#vid-aa).

## vid.scrub

```text
vid.scrub step=WHOLE
```

Shows the picture as it is at one moment of the song. A song that plays is stopped.

Table: Arguments of vid.scrub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The moment in sixteenth notes from the start of the song. Below 0 goes back to the normal picture. |

```spl alone
vid.scrub step=64
```

The song does not change.

See also: [`vid.cuePlay`](cmd-video.md#vid-cueplay), [`vid.timeZoom`](cmd-video.md#vid-timezoom).

## vid.seed

```text
vid.seed ch=WHOLE value=NUMBER
```

Sets the number from which a generator draws its colors and shapes. The same number gives the same picture each time.

Table: Arguments of vid.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 1 to 9999 |  | The seed. |

```spl alone
vid.seed ch=1 value=303
```

```result
song.video: added a map
```

See also: [`vid.random`](cmd-video.md#vid-random), [`vid.preset`](cmd-video.md#vid-preset), [`vid.gen`](cmd-video.md#vid-gen).

## vid.sel

```text
vid.sel ch=WHOLE
```

Selects a layer, so that its settings are shown.

Table: Arguments of vid.sel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.sel ch=2
```

The song does not change.

See also: [`vid.source`](cmd-video.md#vid-source).

## vid.showMusic

```text
vid.showMusic
```

Shows the notes of the song above the layers in the sequence, or hides them. They help to line up cuts with the music.

```spl alone
vid.showMusic
```

The song does not change.

See also: [`vid.timeZoom`](cmd-video.md#vid-timezoom).

## vid.social

```text
vid.social format=TEXT
```

Frames the picture for the place where the film is shown.

Table: Arguments of vid.social

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `format` | string | Yes |  |  | "16:9" wide, "9:16" tall, "1:1" square or "OFF". "16:9" also sets the wide size of the picture. |

```spl alone
vid.social format="9:16"
```

The song does not change.

See also: [`vid.wide`](cmd-video.md#vid-wide), [`vid.titleCard`](cmd-video.md#vid-titlecard).

## vid.solo

```text
vid.solo ch=WHOLE
```

Shows a layer alone, or ends that. When several layers are soloed, all of them show.

Table: Arguments of vid.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.solo ch=0
```

```result
song.video: added a map
```

See also: [`vid.mute`](cmd-video.md#vid-mute), [`vid.visible`](cmd-video.md#vid-visible).

## vid.source

```text
vid.source ch=WHOLE
```

Opens the settings and the ready-made looks of a layer's generator.

Table: Arguments of vid.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |

```spl alone
vid.source ch=1
```

The song does not change.

See also: [`vid.knob`](cmd-video.md#vid-knob), [`vid.preset`](cmd-video.md#vid-preset).

## vid.speed

```text
vid.speed ch=WHOLE value=NUMBER
```

Sets how fast the generator of a layer moves.

Table: Arguments of vid.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 0 to 255 |  | 64 is the speed the generator was made for, 128 is twice as fast and 0 stands still. |

```spl alone
vid.speed ch=1 value=32
```

```result
song.video: added a map
```

See also: [`vid.gen`](cmd-video.md#vid-gen), [`vid.preset`](cmd-video.md#vid-preset).

## vid.text

```text
vid.text ch=WHOLE value=TEXT
```

Sets the words that a WORDS layer shows from the start of the song.

Table: Arguments of vid.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | string | Yes |  |  | The words, up to 49 characters. A "/" starts the second line. An empty string shows the words that a track sings. |

```spl alone
vid.text ch=0 value="NIGHT TRAIN/SIDE TWO"
```

```result
song.video: added a map
```

See also: [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.font`](cmd-video.md#vid-font), [`vid.look`](cmd-video.md#vid-look), [`vid.title`](cmd-video.md#vid-title).

## vid.timeZoom

```text
vid.timeZoom bars=WHOLE [k=WHOLE]
```

Sets how many bars of the sequence fit in the window.

Table: Arguments of vid.timeZoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | whole number | Yes |  |  | 8, 16, 32 or 64. 0 shows the whole song. |
| `k` | whole number | No |  |  | The cue that the view stays around. Left out, the selected cue. |

```spl alone
vid.timeZoom bars=16
```

The song does not change.

See also: [`vid.findClip`](cmd-video.md#vid-findclip), [`vid.showMusic`](cmd-video.md#vid-showmusic).

## vid.title

```text
vid.title text=TEXT font=TEXT look=TEXT speed=WHOLE knobs=LIST [seed=WHOLE]
```

Saves a scene of words among the scenes of the song. `vid.place` puts it into the sequence.

Table: Arguments of vid.title

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The words, up to 49 characters. A "/" starts the second line. |
| `font` | string | Yes |  |  | The typeface by name: "SANS", "WIDE", "SERIF", "PIXEL" and the others of `vid.font`. |
| `look` | string | Yes |  |  | "CHROME", "AIRBRUSH", "NEON" or "SOLID". |
| `speed` | whole number | Yes | 0 to 255 |  | How fast the words move. 64 is normal. |
| `knobs` | list | Yes |  |  | The settings of the WORDS generator, in the order of `vid.knob`. An empty list keeps them all at their own. |
| `seed` | whole number | No | 1 to 9999 |  | The seed of the colors. Left out, 1. |

```spl alone
vid.title text="NIGHT TRAIN/SIDE TWO" font="SERIF" look="NEON" speed=64 knobs=[1]
```

```result
song.video: added a map
```

See also: [`vid.place`](cmd-video.md#vid-place), [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.cueWords`](cmd-video.md#vid-cuewords).

## vid.titleCard

```text
vid.titleCard
```

Shows the title, the key and the tempo of the song in the frame from `vid.social`, or hides them.

```spl alone
vid.social format="9:16"
vid.titleCard
```

The song does not change.

See also: [`vid.social`](cmd-video.md#vid-social).

## vid.trails

```text
vid.trails value=NUMBER
```

Sets how much of the last picture stays while the next is drawn, so that movement leaves a smear.

Table: Arguments of vid.trails

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 255 |  | 0 is off. Higher numbers leave a longer smear. |

```spl alone
vid.trails value=90
```

```result
song.video: added a map
```

See also: [`vid.echo`](cmd-video.md#vid-echo), [`vid.pulse`](cmd-video.md#vid-pulse).

## vid.trig

```text
vid.trig ch=WHOLE value=WHOLE
```

Chooses what starts the envelope of a layer.

Table: Arguments of vid.trig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 NOTES starts it on each note. 1 SYLLABLES also starts it on each syllable that is sung. |

```spl alone
vid.trig ch=0 value=1
```

```result
song.video: added a map
```

See also: [`vid.env`](cmd-video.md#vid-env), [`vid.from`](cmd-video.md#vid-from).

## vid.visible

```text
vid.visible ch=WHOLE on=WHOLE
```

Shows or hides a layer. Showing it also releases its mute, raises a fader that is at 0 to 255, and adds it to the soloed layers if there are any.

Table: Arguments of vid.visible

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `on` | whole number | Yes |  |  | 1 shows the layer and 0 hides it. |

```spl alone
vid.visible ch=2 on=1
```

```result
song.video: added a map
```

See also: [`vid.mute`](cmd-video.md#vid-mute), [`vid.solo`](cmd-video.md#vid-solo), [`vid.fader`](cmd-video.md#vid-fader).

## vid.wide

```text
vid.wide value=WHOLE
```

Sets the size of the picture.

Table: Arguments of vid.wide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 is 320 by 200 pixels. 1 is 384 by 216, the wide shape of a modern screen. |

> **Note:** The wide size takes the memory that `vid.echo` uses, so the echo is off with it.

```spl alone
vid.wide value=1
```

```result
song.video: added a map
```

See also: [`vid.social`](cmd-video.md#vid-social), [`vid.fps`](cmd-video.md#vid-fps), [`vid.echo`](cmd-video.md#vid-echo).

## vid.wipeFam

```text
vid.wipeFam value=WHOLE
```

Chooses the family of wipes that the sheet of wipes shows.

Table: Arguments of vid.wipeFam

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 16 |  | The family, counted from 0. |

```spl alone
vid.wipeFam value=2
```

The song does not change.

See also: [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.wipeSheet

```text
vid.wipeSheet k=WHOLE
```

Opens the sheet of all wipes to choose one for a cue.

Table: Arguments of vid.wipeSheet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The cue, counted from 0 in the order of the sequence: by bar, and within a bar by layer. |

```spl alone
vid.cueAdd bar=4 ch=0 do="WIPE IN"
vid.wipeSheet k=0
```

The song does not change.

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.wipeTry`](cmd-video.md#vid-wipetry).

## vid.wipeTry

```text
vid.wipeTry value=WHOLE [k=WHOLE]
```

Runs a wipe once over the picture, to see it. The song does not change.

Table: Arguments of vid.wipeTry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -2 to 371 |  | The wipe, counted from 0. -2 is the wipe design of the layer. |
| `k` | whole number | No |  |  | A cue whose layer, edge and color the trial uses. Left out, the selected layer. |

```spl alone
vid.wipeTry value=8
```

The song does not change.

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.wipeSheet`](cmd-video.md#vid-wipesheet).

## vid.wprog

```text
vid.wprog ch=WHOLE value=WHOLE
```

Chooses the wipe design that a layer uses for cues whose wipe is -2.

Table: Arguments of vid.wprog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | whole number | Yes |  |  | 0 for none, 1 for the first wipe design of the song, 2 for the second, and so on. |

Needs: a wipe design in the song.

```spl alone
design.open tool=4 value=0
vid.wprog ch=0 value=1
```

```result
song.video: added a map
```

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.fx`](cmd-video.md#vid-fx), [`design.open`](cmd-design.md#design-open).

## vid.x

```text
vid.x ch=WHOLE value=NUMBER
```

Moves a layer to the left or the right.

Table: Arguments of vid.x

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | -320 to 320 |  | The distance from the middle in pixels. Below 0 is left. |

```spl alone
vid.x ch=0 value=-40
```

```result
song.video: added a map
```

See also: [`vid.y`](cmd-video.md#vid-y), [`vid.zoom`](cmd-video.md#vid-zoom), [`motion.home`](cmd-motion.md#motion-home).

## vid.y

```text
vid.y ch=WHOLE value=NUMBER
```

Moves a layer up or down.

Table: Arguments of vid.y

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | -200 to 200 |  | The distance from the middle in pixels. Below 0 is up. |

```spl alone
vid.y ch=0 value=60
```

```result
song.video: added a map
```

See also: [`vid.x`](cmd-video.md#vid-x), [`vid.zoom`](cmd-video.md#vid-zoom), [`motion.home`](cmd-motion.md#motion-home).

## vid.zoom

```text
vid.zoom ch=WHOLE value=NUMBER
```

Sets the size of a layer around its middle.

Table: Arguments of vid.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  | The layer, counted from 0 at the back to 3 in front. |
| `value` | number | Yes | 32 to 1024 |  | 256 is its own size, 128 is half and 512 is twice as large. |

```spl alone
vid.zoom ch=0 value=384
```

```result
song.video: added a map
```

See also: [`vid.x`](cmd-video.md#vid-x), [`vid.y`](cmd-video.md#vid-y), [`motion.home`](cmd-motion.md#motion-home).

## Related topics

- [Video](../video.md)
- [Pictures](../pictures.md)
