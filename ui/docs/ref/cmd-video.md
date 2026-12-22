# Video commands

<!-- reference -->

Video commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`vid.a`](#vid-a) | Frames from a note to its peak (layer 1). |
| [`vid.aa`](#vid-aa) | Smooths the picture's jagged edges. HIGH smooths more and costs more chip. |
| [`vid.artBrush`](#vid-artbrush) | The icon as PAINT's brush, on slot 1: each press stamps it. |
| [`vid.artCat`](#vid-artcat) | Which of the clip art disk's drawers is shown. |
| [`vid.artPick`](#vid-artpick) | An icon from the clip art disk. |
| [`vid.artPut`](#vid-artput) | The icon as a picture in clip slot 1, for a SPRITE or a CLIP source. |
| [`vid.artSize`](#vid-artsize) | How big the icon comes: as drawn, twice or four times. |
| [`vid.backdrop`](#vid-backdrop) | Save a chip picture in Scenes without placing a clip. |
| [`vid.blend`](#vid-blend) | Choose how this layer blends with the ones beneath it (layer 1). |
| [`vid.blocksAir`](#vid-blocksair) | Loop the playlist. Stop to return to your song. |
| [`vid.boxAd`](#vid-boxad) | Which ad the item plays: a short clip for a made-up business. |
| [`vid.boxAdd`](#vid-boxadd) | A new item at the end: a picture, words and music. |
| [`vid.boxBars`](#vid-boxbars) | How many bars the item is on, at its music's tempo. |
| [`vid.boxBg`](#vid-boxbg) | Choose a generator or copy a scene from your song into the playlist. |
| [`vid.boxCrawl`](#vid-boxcrawl) | A line crawling along the bottom. Empty: none. |
| [`vid.boxDel`](#vid-boxdel) | Delete the item. |
| [`vid.boxDup`](#vid-boxdup) | A copy of the item, after it. |
| [`vid.boxEvery`](#vid-boxevery) | Played every loop, or only every so many. |
| [`vid.boxFont`](#vid-boxfont) | The face the words are set in. |
| [`vid.boxKind`](#vid-boxkind) | Your words, the time, the temperature, none, or an AD. |
| [`vid.boxLen`](#vid-boxlen) | The item on for its seconds, its bars, or the length of its song. |
| [`vid.boxLook`](#vid-boxlook) | How the words are finished. |
| [`vid.boxMove`](#vid-boxmove) | Move the item later. |
| [`vid.boxMusic`](#vid-boxmusic) | What plays: your song, a scene, the band, or silence. |
| [`vid.boxPage`](#vid-boxpage) | A page of the items. |
| [`vid.boxPick`](#vid-boxpick) | Open item 1. |
| [`vid.boxPre`](#vid-boxpre) | One of the picture's presets. |
| [`vid.boxRandom`](#vid-boxrandom) | A new random picture for the item. |
| [`vid.boxSecs`](#vid-boxsecs) | How long the item is on the air. |
| [`vid.boxSkip`](#vid-boxskip) | Skip this item without deleting it. |
| [`vid.boxText`](#vid-boxtext) | What the item says. / starts line 2. |
| [`vid.boxWipe`](#vid-boxwipe) | How the item comes in over the one before. |
| [`vid.capture`](#vid-capture) | Save the layer generator as a scene and link its entrances. |
| [`vid.cart`](#vid-cart) | Eject Type Cartridge 1. Its eight faces will appear in Sans. |
| [`vid.clip`](#vid-clip) | The clip slot a CLIP source plays (layer 1). |
| [`vid.clipCat`](#vid-clipcat) | Its number in the film library's catalogue. |
| [`vid.clipDel`](#vid-clipdel) | Empty clip slot 1. |
| [`vid.clipFill`](#vid-clipfill) | Choose a film for clip slot 1. |
| [`vid.clipImport`](#vid-clipimport) | A picture or a film into clip slot 1. |
| [`vid.clipLength`](#vid-cliplength) | Length in bars, up to the next cut or wipe, or open to play on. |
| [`vid.clipLicence`](#vid-cliplicence) | Whose it is, and how it may be used. |
| [`vid.clipName`](#vid-clipname) | The clip's name, as its slot shows it. |
| [`vid.clipNote`](#vid-clipnote) | What the clip is, in your words. |
| [`vid.clipPick`](#vid-clippick) | Clip slot 1: its name, note and source below. |
| [`vid.clipTest`](#vid-cliptest) | Fill slot 1 with moving colour bars. |
| [`vid.clipTitle`](#vid-cliptitle) | The film it came from. |
| [`vid.clipYear`](#vid-clipyear) | When the film was made. |
| [`vid.cueAdd`](#vid-cueadd) | Add a cut or wipe on this layer. |
| [`vid.cueBar`](#vid-cuebar) | The bar the cue starts on. |
| [`vid.cueBcol`](#vid-cuebcol) | The colour of the band along the edge. |
| [`vid.cueBeats`](#vid-cuebeats) | How many beats a wipe takes. |
| [`vid.cueBorder`](#vid-cueborder) | A band of colour along the wipe's edge. 0 is none. |
| [`vid.cueCh`](#vid-cuech) | The layer this cue changes. |
| [`vid.cueDel`](#vid-cuedel) | Delete the cue. |
| [`vid.cueDo`](#vid-cuedo) | In or out, cut or wiped over its beats, or WORDS: new text. |
| [`vid.cuePlay`](#vid-cueplay) | Play from the bar before cue 1, to see it. |
| [`vid.cueRev`](#vid-cuerev) | The wipe run the other way. An iris closes instead. |
| [`vid.cueSoft`](#vid-cuesoft) | How soft the wipe's edge is. 0 is a hard line. |
| [`vid.cueText`](#vid-cuetext) | Use / for a second line. Clear the text to restore the original words. |
| [`vid.cueWipe`](#vid-cuewipe) | The cue's wipe, one of 372. |
| [`vid.cueWords`](#vid-cuewords) | Change the text on a Words layer from this bar on. |
| [`vid.d`](#vid-d) | Frames from the peak to the sustain (layer 1). |
| [`vid.depth`](#vid-depth) | How far PULSE lifts the picture. At most a quarter: never a flash. |
| [`vid.disk`](#vid-disk) | Eight pixel faces for WORDS, on a disk. Out, they are drawn as SANS. |
| [`vid.echo`](#vid-echo) | A picture held every so many frames and mixed back: it stutters. |
| [`vid.echoMix`](#vid-echomix) | How much of the held picture comes back. |
| [`vid.env`](#vid-env) | Let notes shape layer opacity. Pick a track in Notes From (layer 1). |
| [`vid.eye`](#vid-eye) | Move the camera closer to exaggerate perspective (layer 1). |
| [`vid.fader`](#vid-fader) | Set the opacity of this layer (layer 1). |
| [`vid.findClip`](#vid-findclip) | Go to this appearance in Sequence. |
| [`vid.font`](#vid-font) | The typeface WORDS is set in (layer 1). |
| [`vid.fps`](#vid-fps) | The chip's frame rate. 25 in Europe, with more cycles a frame. |
| [`vid.from`](#vid-from) | Choose which track plays this layer (layer 1). |
| [`vid.full`](#vid-full) | The picture alone, filling the screen. Escape leaves (F). |
| [`vid.fullOff`](#vid-fulloff) | Back to the VID page (ESC). |
| [`vid.fx`](#vid-fx) | Apply a picture effect to this layer (layer 1). |
| [`vid.gen`](#vid-gen) | What the layer draws between scene changes (layer 1). |
| [`vid.generatorName`](#vid-generatorname) | Rename this scene everywhere it appears. |
| [`vid.independent`](#vid-independent) | Copy this scene for this clip only, keeping the timing and wipe. |
| [`vid.join`](#vid-join) | Cut, dissolve or wipe from the previous scene on this layer. |
| [`vid.kara`](#vid-kara) | The singer's lines over the picture, sung a syllable at a time. |
| [`vid.karaBars`](#vid-karabars) | The singer's notes as bars by pitch, over the lines. |
| [`vid.karaFrom`](#vid-karafrom) | The track whose words the lines show. |
| [`vid.karaSing`](#vid-karasing) | Sing into the microphone: your pitch as a line on the bars, and a score. |
| [`vid.knob`](#vid-knob) | How the words move (layer 1). |
| [`vid.layer`](#vid-layer) | Layer default. |
| [`vid.level`](#vid-level) | Let track loudness control layer opacity (layer 1). |
| [`vid.libCat`](#vid-libcat) | Its number in the film library's catalogue. |
| [`vid.libKind`](#vid-libkind) | Show films, clip art or photos. |
| [`vid.libLen`](#vid-liblen) | How many of its 64 frames the film brings. MOST: what fits. |
| [`vid.libLicence`](#vid-liblicence) | Whose it is, and how it may be used. |
| [`vid.libName`](#vid-libname) | The film's name in the library. Kept on this machine. |
| [`vid.libNote`](#vid-libnote) | What the film is, in your words. Kept on this machine. |
| [`vid.libOpen`](#vid-libopen) | The film library. |
| [`vid.libPick`](#vid-libpick) | A film from the library: its note and where it came from below. |
| [`vid.libPut`](#vid-libput) | The film into clip slot 1, its note and source with it. |
| [`vid.libSlot`](#vid-libslot) | The clip slot the film goes into. |
| [`vid.libTitle`](#vid-libtitle) | The film it came from. Kept on this machine. |
| [`vid.libYear`](#vid-libyear) | When the film was made. Kept on this machine. |
| [`vid.look`](#vid-look) | How WORDS is finished. Chrome, airbrushed, neon or flat (layer 1). |
| [`vid.loopA`](#vid-loopa) | The clip's loop starts at this frame (layer 1). |
| [`vid.loopB`](#vid-loopb) | The clip's loop ends at this frame. 0 is its end (layer 1). |
| [`vid.mangle`](#vid-mangle) | Change this clip without editing its scene. Timing uses sixteenths. |
| [`vid.more`](#vid-more) | Clip storage, cue list, generator settings and broadcast tools. |
| [`vid.mute`](#vid-mute) | Hide this picture and keep the fader setting (layer 1). |
| [`vid.photoCat`](#vid-photocat) | Which of the photo disk's drawers is shown. |
| [`vid.photoPaint`](#vid-photopaint) | The photo to PAINT's PHOTO panel, for slot 1: KEEP stores it. |
| [`vid.photoPick`](#vid-photopick) | A stock photo: its card below. Put it in a slot, or retouch it in PAINT. |
| [`vid.photoPut`](#vid-photoput) | The photo as a picture in clip slot 1, its card with it. |
| [`vid.ping`](#vid-ping) | The clip's loop runs back and forth (layer 1). |
| [`vid.place`](#vid-place) | Place scene. |
| [`vid.preset`](#vid-preset) | The source set as POP (layer 1). |
| [`vid.previewLoop`](#vid-previewloop) | Loop up to four seconds from the selected cut or ruler. |
| [`vid.previewMix`](#vid-previewmix) | Try this scene with all layers at the chosen bar. Switch off to see it alone. |
| [`vid.prog`](#vid-prog) | Which of the song's picture designs the USER source draws (layer 1). |
| [`vid.pulse`](#vid-pulse) | A soft swell of light on the beat. Never a flash, at most 3 a second. |
| [`vid.r`](#vid-r) | Frames from the note's end to nothing (layer 1). |
| [`vid.random`](#vid-random) | New settings and seed, within sensible limits (layer 1). |
| [`vid.render`](#vid-render) | The song and its picture as a film file, from the first bar to the last. |
| [`vid.rotX`](#vid-rotx) | Rotation around X: tilts toward or away from you, in degrees (layer 1). |
| [`vid.rotY`](#vid-roty) | Rotation around Y: turns left or right, in degrees (layer 1). |
| [`vid.rotZ`](#vid-rotz) | Rotation around Z: spins on the screen, in degrees (layer 1). |
| [`vid.s`](#vid-s) | Set layer opacity while a note is held (layer 1). |
| [`vid.saveVariation`](#vid-savevariation) | Give this clip its own scene. New appearances start with these Mangle settings. |
| [`vid.scan`](#vid-scan) | The odd lines darkened, as a tube shows them. |
| [`vid.scenes`](#vid-scenes) | Open a picture or start a new scene. |
| [`vid.screen`](#vid-screen) | How the picture is drawn. Square pixels, smoothed, or with a TV's lines. |
| [`vid.scrub`](#vid-scrub) | Drag to inspect a clean frame, Smear and Stutter wait for playback. |
| [`vid.seed`](#vid-seed) | The generator's seed, which sets its colours and shapes (layer 1). |
| [`vid.sel`](#vid-sel) | Show the layer settings (layer 1). |
| [`vid.showMusic`](#vid-showmusic) | Show the music above the layers to line up cuts with notes. |
| [`vid.snapshot`](#vid-snapshot) | Save a framed PNG cover image for YouTube, Reels, or album art. |
| [`vid.social`](#vid-social) | Frame the picture wide, tall or square for where the video is going. |
| [`vid.solo`](#vid-solo) | Show only the layers with Solo on (layer 1). |
| [`vid.source`](#vid-source) | Open settings and presets for WORDS (layer 1). |
| [`vid.speed`](#vid-speed) | How fast the generator moves. 64 is its own speed (layer 1). |
| [`vid.text`](#vid-text) | Words to show. / starts line 2. Empty: the words a track sings (layer 1). |
| [`vid.timeMenu`](#vid-timemenu) | Choose how many bars to show. |
| [`vid.timeZoom`](#vid-timezoom) | Zoom around the selected cue or preview. Fit shows the whole sequence. |
| [`vid.title`](#vid-title) | Save a title in Scenes. Use a slash for a second line. |
| [`vid.titleCard`](#vid-titlecard) | Overlay song title, key, and BPM inside the social video frame. |
| [`vid.trails`](#vid-trails) | How much of the last picture stays, fading: movement smears. |
| [`vid.trig`](#vid-trig) | Starts the envelope on notes, or on syllables too (layer 1). |
| [`vid.view`](#vid-view) | Choose a video view. |
| [`vid.visible`](#vid-visible) | Hide this layer and keep its opacity. |
| [`vid.wide`](#vid-wide) | 320 by 200, or WIDE 384 by 216. WIDE takes STUTTER's memory. |
| [`vid.wipeFam`](#vid-wipefam) | Which family of wipes the sheet shows. |
| [`vid.wipePage`](#vid-wipepage) | A page of the family's wipes. |
| [`vid.wipeSheet`](#vid-wipesheet) | Pick cue 1's wipe from the sheet. |
| [`vid.wipeTry`](#vid-wipetry) | Run LEFT once on the picture. |
| [`vid.wprog`](#vid-wprog) | The wipe design a cue's ITS OWN wipe uses, or none (layer 1). |
| [`vid.x`](#vid-x) | Move the layer left or right in pixels (layer 1). |
| [`vid.y`](#vid-y) | Move the layer up or down in pixels (layer 1). |
| [`vid.zoom`](#vid-zoom) | Scale the layer around its centre (layer 1). |

## vid.a

```text
vid.a ch=WHOLE value=NUMBER
```

Frames from a note to its peak (layer 1).

Table: Arguments of vid.a

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.aa`](cmd-video.md#vid-aa), [`vid.artBrush`](cmd-video.md#vid-artbrush).

## vid.aa

```text
vid.aa value=WHOLE
```

Smooths the picture's jagged edges. HIGH smooths more and costs more chip.

Table: Arguments of vid.aa

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.a`](cmd-video.md#vid-a), [`vid.artBrush`](cmd-video.md#vid-artbrush), [`vid.artCat`](cmd-video.md#vid-artcat).

## vid.artBrush

```text
vid.artBrush
```

The icon as PAINT's brush, on slot 1: each press stamps it.

See also: [`vid.a`](cmd-video.md#vid-a), [`vid.aa`](cmd-video.md#vid-aa), [`vid.artCat`](cmd-video.md#vid-artcat), [`vid.artPick`](cmd-video.md#vid-artpick).

## vid.artCat

```text
vid.artCat value=WHOLE
```

Which of the clip art disk's drawers is shown.

Table: Arguments of vid.artCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.aa`](cmd-video.md#vid-aa), [`vid.artBrush`](cmd-video.md#vid-artbrush), [`vid.artPick`](cmd-video.md#vid-artpick), [`vid.artPut`](cmd-video.md#vid-artput).

## vid.artPick

```text
vid.artPick k=WHOLE
```

An icon from the clip art disk.

Table: Arguments of vid.artPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.artBrush`](cmd-video.md#vid-artbrush), [`vid.artCat`](cmd-video.md#vid-artcat), [`vid.artPut`](cmd-video.md#vid-artput), [`vid.artSize`](cmd-video.md#vid-artsize).

## vid.artPut

```text
vid.artPut
```

The icon as a picture in clip slot 1, for a SPRITE or a CLIP source.

See also: [`vid.artCat`](cmd-video.md#vid-artcat), [`vid.artPick`](cmd-video.md#vid-artpick), [`vid.artSize`](cmd-video.md#vid-artsize), [`vid.backdrop`](cmd-video.md#vid-backdrop).

## vid.artSize

```text
vid.artSize value=WHOLE
```

How big the icon comes: as drawn, twice or four times.

Table: Arguments of vid.artSize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.artPick`](cmd-video.md#vid-artpick), [`vid.artPut`](cmd-video.md#vid-artput), [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.blend`](cmd-video.md#vid-blend).

## vid.backdrop

```text
vid.backdrop name=TEXT gen=TEXT speed=WHOLE knobs=LIST [seed=WHOLE]
```

Save a chip picture in Scenes without placing a clip.

Table: Arguments of vid.backdrop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `gen` | string | Yes |  |  |  |
| `speed` | whole number | Yes |  |  |  |
| `knobs` | list | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`vid.artPut`](cmd-video.md#vid-artput), [`vid.artSize`](cmd-video.md#vid-artsize), [`vid.blend`](cmd-video.md#vid-blend), [`vid.blocksAir`](cmd-video.md#vid-blocksair).

## vid.blend

```text
vid.blend ch=WHOLE value=WHOLE
```

Choose how this layer blends with the ones beneath it (layer 1).

Table: Arguments of vid.blend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.artSize`](cmd-video.md#vid-artsize), [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.blocksAir`](cmd-video.md#vid-blocksair), [`vid.boxAd`](cmd-video.md#vid-boxad).

## vid.blocksAir

```text
vid.blocksAir
```

Loop the playlist. Stop to return to your song.

See also: [`vid.backdrop`](cmd-video.md#vid-backdrop), [`vid.blend`](cmd-video.md#vid-blend), [`vid.boxAd`](cmd-video.md#vid-boxad), [`vid.boxAdd`](cmd-video.md#vid-boxadd).

## vid.boxAd

```text
vid.boxAd n=WHOLE value=WHOLE
```

Which ad the item plays: a short clip for a made-up business.

Table: Arguments of vid.boxAd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.blend`](cmd-video.md#vid-blend), [`vid.blocksAir`](cmd-video.md#vid-blocksair), [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxBars`](cmd-video.md#vid-boxbars).

## vid.boxAdd

```text
vid.boxAdd
```

A new item at the end: a picture, words and music.

See also: [`vid.blocksAir`](cmd-video.md#vid-blocksair), [`vid.boxAd`](cmd-video.md#vid-boxad), [`vid.boxBars`](cmd-video.md#vid-boxbars), [`vid.boxBg`](cmd-video.md#vid-boxbg).

## vid.boxBars

```text
vid.boxBars n=WHOLE value=NUMBER
```

How many bars the item is on, at its music's tempo.

Table: Arguments of vid.boxBars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.boxAd`](cmd-video.md#vid-boxad), [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl).

## vid.boxBg

```text
vid.boxBg n=WHOLE value=WHOLE
```

Choose a generator or copy a scene from your song into the playlist.

Table: Arguments of vid.boxBg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxAdd`](cmd-video.md#vid-boxadd), [`vid.boxBars`](cmd-video.md#vid-boxbars), [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl), [`vid.boxDel`](cmd-video.md#vid-boxdel).

## vid.boxCrawl

```text
vid.boxCrawl n=WHOLE value=TEXT
```

A line crawling along the bottom. Empty: none.

Table: Arguments of vid.boxCrawl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.boxBars`](cmd-video.md#vid-boxbars), [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxDel`](cmd-video.md#vid-boxdel), [`vid.boxDup`](cmd-video.md#vid-boxdup).

## vid.boxDel

```text
vid.boxDel n=WHOLE
```

Delete the item.

Table: Arguments of vid.boxDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`vid.boxBg`](cmd-video.md#vid-boxbg), [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl), [`vid.boxDup`](cmd-video.md#vid-boxdup), [`vid.boxEvery`](cmd-video.md#vid-boxevery).

## vid.boxDup

```text
vid.boxDup n=WHOLE
```

A copy of the item, after it.

Table: Arguments of vid.boxDup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`vid.boxCrawl`](cmd-video.md#vid-boxcrawl), [`vid.boxDel`](cmd-video.md#vid-boxdel), [`vid.boxEvery`](cmd-video.md#vid-boxevery), [`vid.boxFont`](cmd-video.md#vid-boxfont).

## vid.boxEvery

```text
vid.boxEvery n=WHOLE value=NUMBER
```

Played every loop, or only every so many.

Table: Arguments of vid.boxEvery

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.boxDel`](cmd-video.md#vid-boxdel), [`vid.boxDup`](cmd-video.md#vid-boxdup), [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.boxKind`](cmd-video.md#vid-boxkind).

## vid.boxFont

```text
vid.boxFont n=WHOLE value=WHOLE
```

The face the words are set in.

Table: Arguments of vid.boxFont

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxDup`](cmd-video.md#vid-boxdup), [`vid.boxEvery`](cmd-video.md#vid-boxevery), [`vid.boxKind`](cmd-video.md#vid-boxkind), [`vid.boxLen`](cmd-video.md#vid-boxlen).

## vid.boxKind

```text
vid.boxKind n=WHOLE value=WHOLE
```

Your words, the time, the temperature, none, or an AD.

Table: Arguments of vid.boxKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxEvery`](cmd-video.md#vid-boxevery), [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxLook`](cmd-video.md#vid-boxlook).

## vid.boxLen

```text
vid.boxLen n=WHOLE value=WHOLE
```

The item on for its seconds, its bars, or the length of its song.

Table: Arguments of vid.boxLen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxFont`](cmd-video.md#vid-boxfont), [`vid.boxKind`](cmd-video.md#vid-boxkind), [`vid.boxLook`](cmd-video.md#vid-boxlook), [`vid.boxMove`](cmd-video.md#vid-boxmove).

## vid.boxLook

```text
vid.boxLook n=WHOLE value=WHOLE
```

How the words are finished.

Table: Arguments of vid.boxLook

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxKind`](cmd-video.md#vid-boxkind), [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxMove`](cmd-video.md#vid-boxmove), [`vid.boxMusic`](cmd-video.md#vid-boxmusic).

## vid.boxMove

```text
vid.boxMove n=WHOLE d=WHOLE
```

Move the item later.

Table: Arguments of vid.boxMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `d` | whole number | Yes |  |  |  |

See also: [`vid.boxLen`](cmd-video.md#vid-boxlen), [`vid.boxLook`](cmd-video.md#vid-boxlook), [`vid.boxMusic`](cmd-video.md#vid-boxmusic), [`vid.boxPage`](cmd-video.md#vid-boxpage).

## vid.boxMusic

```text
vid.boxMusic n=WHOLE value=WHOLE
```

What plays: your song, a scene, the band, or silence.

Table: Arguments of vid.boxMusic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxLook`](cmd-video.md#vid-boxlook), [`vid.boxMove`](cmd-video.md#vid-boxmove), [`vid.boxPage`](cmd-video.md#vid-boxpage), [`vid.boxPick`](cmd-video.md#vid-boxpick).

## vid.boxPage

```text
vid.boxPage value=WHOLE
```

A page of the items.

Table: Arguments of vid.boxPage

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxMove`](cmd-video.md#vid-boxmove), [`vid.boxMusic`](cmd-video.md#vid-boxmusic), [`vid.boxPick`](cmd-video.md#vid-boxpick), [`vid.boxPre`](cmd-video.md#vid-boxpre).

## vid.boxPick

```text
vid.boxPick n=WHOLE
```

Open item 1.

Table: Arguments of vid.boxPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`vid.boxMusic`](cmd-video.md#vid-boxmusic), [`vid.boxPage`](cmd-video.md#vid-boxpage), [`vid.boxPre`](cmd-video.md#vid-boxpre), [`vid.boxRandom`](cmd-video.md#vid-boxrandom).

## vid.boxPre

```text
vid.boxPre n=WHOLE value=WHOLE
```

One of the picture's presets.

Table: Arguments of vid.boxPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxPage`](cmd-video.md#vid-boxpage), [`vid.boxPick`](cmd-video.md#vid-boxpick), [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.boxSecs`](cmd-video.md#vid-boxsecs).

## vid.boxRandom

```text
vid.boxRandom n=WHOLE
```

A new random picture for the item.

Table: Arguments of vid.boxRandom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`vid.boxPick`](cmd-video.md#vid-boxpick), [`vid.boxPre`](cmd-video.md#vid-boxpre), [`vid.boxSecs`](cmd-video.md#vid-boxsecs), [`vid.boxSkip`](cmd-video.md#vid-boxskip).

## vid.boxSecs

```text
vid.boxSecs n=WHOLE value=NUMBER
```

How long the item is on the air.

Table: Arguments of vid.boxSecs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.boxPre`](cmd-video.md#vid-boxpre), [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.boxSkip`](cmd-video.md#vid-boxskip), [`vid.boxText`](cmd-video.md#vid-boxtext).

## vid.boxSkip

```text
vid.boxSkip n=WHOLE
```

Skip this item without deleting it.

Table: Arguments of vid.boxSkip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`vid.boxRandom`](cmd-video.md#vid-boxrandom), [`vid.boxSecs`](cmd-video.md#vid-boxsecs), [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.boxWipe`](cmd-video.md#vid-boxwipe).

## vid.boxText

```text
vid.boxText n=WHOLE value=TEXT
```

What the item says. / starts line 2.

Table: Arguments of vid.boxText

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.boxSecs`](cmd-video.md#vid-boxsecs), [`vid.boxSkip`](cmd-video.md#vid-boxskip), [`vid.boxWipe`](cmd-video.md#vid-boxwipe), [`vid.capture`](cmd-video.md#vid-capture).

## vid.boxWipe

```text
vid.boxWipe n=WHOLE value=WHOLE
```

How the item comes in over the one before.

Table: Arguments of vid.boxWipe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.boxSkip`](cmd-video.md#vid-boxskip), [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.capture`](cmd-video.md#vid-capture), [`vid.cart`](cmd-video.md#vid-cart).

## vid.capture

```text
vid.capture ch=WHOLE [name=TEXT]
```

Save the layer generator as a scene and link its entrances.

Table: Arguments of vid.capture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`vid.boxText`](cmd-video.md#vid-boxtext), [`vid.boxWipe`](cmd-video.md#vid-boxwipe), [`vid.cart`](cmd-video.md#vid-cart), [`vid.clip`](cmd-video.md#vid-clip).

## vid.cart

```text
vid.cart
```

Eject Type Cartridge 1. Its eight faces will appear in Sans.

See also: [`vid.boxWipe`](cmd-video.md#vid-boxwipe), [`vid.capture`](cmd-video.md#vid-capture), [`vid.clip`](cmd-video.md#vid-clip), [`vid.clipCat`](cmd-video.md#vid-clipcat).

## vid.clip

```text
vid.clip ch=WHOLE value=WHOLE
```

The clip slot a CLIP source plays (layer 1).

Table: Arguments of vid.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.capture`](cmd-video.md#vid-capture), [`vid.cart`](cmd-video.md#vid-cart), [`vid.clipCat`](cmd-video.md#vid-clipcat), [`vid.clipDel`](cmd-video.md#vid-clipdel).

## vid.clipCat

```text
vid.clipCat slot=WHOLE value=TEXT
```

Its number in the film library's catalogue.

Table: Arguments of vid.clipCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.cart`](cmd-video.md#vid-cart), [`vid.clip`](cmd-video.md#vid-clip), [`vid.clipDel`](cmd-video.md#vid-clipdel), [`vid.clipFill`](cmd-video.md#vid-clipfill).

## vid.clipDel

```text
vid.clipDel slot=WHOLE
```

Empty clip slot 1.

Table: Arguments of vid.clipDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`vid.clip`](cmd-video.md#vid-clip), [`vid.clipCat`](cmd-video.md#vid-clipcat), [`vid.clipFill`](cmd-video.md#vid-clipfill), [`vid.clipImport`](cmd-video.md#vid-clipimport).

## vid.clipFill

```text
vid.clipFill slot=WHOLE
```

Choose a film for clip slot 1.

Table: Arguments of vid.clipFill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`vid.clipCat`](cmd-video.md#vid-clipcat), [`vid.clipDel`](cmd-video.md#vid-clipdel), [`vid.clipImport`](cmd-video.md#vid-clipimport), [`vid.clipLength`](cmd-video.md#vid-cliplength).

## vid.clipImport

```text
vid.clipImport slot=WHOLE
```

A picture or a film into clip slot 1.

Table: Arguments of vid.clipImport

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`vid.clipDel`](cmd-video.md#vid-clipdel), [`vid.clipFill`](cmd-video.md#vid-clipfill), [`vid.clipLength`](cmd-video.md#vid-cliplength), [`vid.clipLicence`](cmd-video.md#vid-cliplicence).

## vid.clipLength

```text
vid.clipLength k=WHOLE value=WHOLE
```

Length in bars, up to the next cut or wipe, or open to play on.

Table: Arguments of vid.clipLength

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.clipFill`](cmd-video.md#vid-clipfill), [`vid.clipImport`](cmd-video.md#vid-clipimport), [`vid.clipLicence`](cmd-video.md#vid-cliplicence), [`vid.clipName`](cmd-video.md#vid-clipname).

## vid.clipLicence

```text
vid.clipLicence slot=WHOLE value=TEXT
```

Whose it is, and how it may be used.

Table: Arguments of vid.clipLicence

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.clipImport`](cmd-video.md#vid-clipimport), [`vid.clipLength`](cmd-video.md#vid-cliplength), [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipNote`](cmd-video.md#vid-clipnote).

## vid.clipName

```text
vid.clipName slot=WHOLE value=TEXT
```

The clip's name, as its slot shows it.

Table: Arguments of vid.clipName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.clipLength`](cmd-video.md#vid-cliplength), [`vid.clipLicence`](cmd-video.md#vid-cliplicence), [`vid.clipNote`](cmd-video.md#vid-clipnote), [`vid.clipPick`](cmd-video.md#vid-clippick).

## vid.clipNote

```text
vid.clipNote slot=WHOLE value=TEXT
```

What the clip is, in your words.

Table: Arguments of vid.clipNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.clipLicence`](cmd-video.md#vid-cliplicence), [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipPick`](cmd-video.md#vid-clippick), [`vid.clipTest`](cmd-video.md#vid-cliptest).

## vid.clipPick

```text
vid.clipPick slot=WHOLE
```

Clip slot 1: its name, note and source below.

Table: Arguments of vid.clipPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`vid.clipName`](cmd-video.md#vid-clipname), [`vid.clipNote`](cmd-video.md#vid-clipnote), [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipTitle`](cmd-video.md#vid-cliptitle).

## vid.clipTest

```text
vid.clipTest slot=WHOLE
```

Fill slot 1 with moving colour bars.

Table: Arguments of vid.clipTest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`vid.clipNote`](cmd-video.md#vid-clipnote), [`vid.clipPick`](cmd-video.md#vid-clippick), [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipYear`](cmd-video.md#vid-clipyear).

## vid.clipTitle

```text
vid.clipTitle slot=WHOLE value=TEXT
```

The film it came from.

Table: Arguments of vid.clipTitle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.clipPick`](cmd-video.md#vid-clippick), [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipYear`](cmd-video.md#vid-clipyear), [`vid.cueAdd`](cmd-video.md#vid-cueadd).

## vid.clipYear

```text
vid.clipYear slot=WHOLE value=TEXT
```

When the film was made.

Table: Arguments of vid.clipYear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.clipTest`](cmd-video.md#vid-cliptest), [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueBar`](cmd-video.md#vid-cuebar).

## vid.cueAdd

```text
vid.cueAdd [bar=WHOLE] [ch=WHOLE] [do=TEXT] [wipe=WHOLE]
```

Add a cut or wipe on this layer.

Table: Arguments of vid.cueAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | No |  |  |  |
| `ch` | whole number | No |  |  |  |
| `do` | string | No |  |  |  |
| `wipe` | whole number | No |  |  |  |

See also: [`vid.clipTitle`](cmd-video.md#vid-cliptitle), [`vid.clipYear`](cmd-video.md#vid-clipyear), [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.cueBcol`](cmd-video.md#vid-cuebcol).

## vid.cueBar

```text
vid.cueBar k=WHOLE value=NUMBER
```

The bar the cue starts on.

Table: Arguments of vid.cueBar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.clipYear`](cmd-video.md#vid-clipyear), [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueBcol`](cmd-video.md#vid-cuebcol), [`vid.cueBeats`](cmd-video.md#vid-cuebeats).

## vid.cueBcol

```text
vid.cueBcol k=WHOLE value=WHOLE
```

The colour of the band along the edge.

Table: Arguments of vid.cueBcol

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.cueBorder`](cmd-video.md#vid-cueborder).

## vid.cueBeats

```text
vid.cueBeats k=WHOLE value=NUMBER
```

How many beats a wipe takes.

Table: Arguments of vid.cueBeats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.cueBar`](cmd-video.md#vid-cuebar), [`vid.cueBcol`](cmd-video.md#vid-cuebcol), [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueCh`](cmd-video.md#vid-cuech).

## vid.cueBorder

```text
vid.cueBorder k=WHOLE value=NUMBER
```

A band of colour along the wipe's edge. 0 is none.

Table: Arguments of vid.cueBorder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.cueBcol`](cmd-video.md#vid-cuebcol), [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.cueCh`](cmd-video.md#vid-cuech), [`vid.cueDel`](cmd-video.md#vid-cuedel).

## vid.cueCh

```text
vid.cueCh k=WHOLE value=WHOLE
```

The layer this cue changes.

Table: Arguments of vid.cueCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.cueBeats`](cmd-video.md#vid-cuebeats), [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueDel`](cmd-video.md#vid-cuedel), [`vid.cueDo`](cmd-video.md#vid-cuedo).

## vid.cueDel

```text
vid.cueDel k=WHOLE
```

Delete the cue.

Table: Arguments of vid.cueDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.cueBorder`](cmd-video.md#vid-cueborder), [`vid.cueCh`](cmd-video.md#vid-cuech), [`vid.cueDo`](cmd-video.md#vid-cuedo), [`vid.cuePlay`](cmd-video.md#vid-cueplay).

## vid.cueDo

```text
vid.cueDo k=WHOLE value=WHOLE
```

In or out, cut or wiped over its beats, or WORDS: new text.

Table: Arguments of vid.cueDo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.cueCh`](cmd-video.md#vid-cuech), [`vid.cueDel`](cmd-video.md#vid-cuedel), [`vid.cuePlay`](cmd-video.md#vid-cueplay), [`vid.cueRev`](cmd-video.md#vid-cuerev).

## vid.cuePlay

```text
vid.cuePlay k=WHOLE
```

Play from the bar before cue 1, to see it.

Table: Arguments of vid.cuePlay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.cueDel`](cmd-video.md#vid-cuedel), [`vid.cueDo`](cmd-video.md#vid-cuedo), [`vid.cueRev`](cmd-video.md#vid-cuerev), [`vid.cueSoft`](cmd-video.md#vid-cuesoft).

## vid.cueRev

```text
vid.cueRev k=WHOLE
```

The wipe run the other way. An iris closes instead.

Table: Arguments of vid.cueRev

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.cueDo`](cmd-video.md#vid-cuedo), [`vid.cuePlay`](cmd-video.md#vid-cueplay), [`vid.cueSoft`](cmd-video.md#vid-cuesoft), [`vid.cueText`](cmd-video.md#vid-cuetext).

## vid.cueSoft

```text
vid.cueSoft k=WHOLE value=NUMBER
```

How soft the wipe's edge is. 0 is a hard line.

Table: Arguments of vid.cueSoft

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.cuePlay`](cmd-video.md#vid-cueplay), [`vid.cueRev`](cmd-video.md#vid-cuerev), [`vid.cueText`](cmd-video.md#vid-cuetext), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## vid.cueText

```text
vid.cueText k=WHOLE value=TEXT
```

Use / for a second line. Clear the text to restore the original words.

Table: Arguments of vid.cueText

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.cueRev`](cmd-video.md#vid-cuerev), [`vid.cueSoft`](cmd-video.md#vid-cuesoft), [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.cueWords`](cmd-video.md#vid-cuewords).

## vid.cueWipe

```text
vid.cueWipe k=WHOLE value=WHOLE
```

The cue's wipe, one of 372.

Table: Arguments of vid.cueWipe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.cueSoft`](cmd-video.md#vid-cuesoft), [`vid.cueText`](cmd-video.md#vid-cuetext), [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.d`](cmd-video.md#vid-d).

## vid.cueWords

```text
vid.cueWords [bar=WHOLE] [ch=WHOLE] [value=TEXT]
```

Change the text on a Words layer from this bar on.

Table: Arguments of vid.cueWords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | No |  |  |  |
| `ch` | whole number | No |  |  |  |
| `value` | string | No |  |  |  |

See also: [`vid.cueText`](cmd-video.md#vid-cuetext), [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.d`](cmd-video.md#vid-d), [`vid.depth`](cmd-video.md#vid-depth).

## vid.d

```text
vid.d ch=WHOLE value=NUMBER
```

Frames from the peak to the sustain (layer 1).

Table: Arguments of vid.d

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.cueWipe`](cmd-video.md#vid-cuewipe), [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.depth`](cmd-video.md#vid-depth), [`vid.disk`](cmd-video.md#vid-disk).

## vid.depth

```text
vid.depth value=NUMBER
```

How far PULSE lifts the picture. At most a quarter: never a flash.

Table: Arguments of vid.depth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`vid.cueWords`](cmd-video.md#vid-cuewords), [`vid.d`](cmd-video.md#vid-d), [`vid.disk`](cmd-video.md#vid-disk), [`vid.echo`](cmd-video.md#vid-echo).

## vid.disk

```text
vid.disk
```

Eight pixel faces for WORDS, on a disk. Out, they are drawn as SANS.

See also: [`vid.d`](cmd-video.md#vid-d), [`vid.depth`](cmd-video.md#vid-depth), [`vid.echo`](cmd-video.md#vid-echo), [`vid.echoMix`](cmd-video.md#vid-echomix).

## vid.echo

```text
vid.echo value=NUMBER
```

A picture held every so many frames and mixed back: it stutters.

Table: Arguments of vid.echo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`vid.depth`](cmd-video.md#vid-depth), [`vid.disk`](cmd-video.md#vid-disk), [`vid.echoMix`](cmd-video.md#vid-echomix), [`vid.env`](cmd-video.md#vid-env).

## vid.echoMix

```text
vid.echoMix value=NUMBER
```

How much of the held picture comes back.

Table: Arguments of vid.echoMix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`vid.disk`](cmd-video.md#vid-disk), [`vid.echo`](cmd-video.md#vid-echo), [`vid.env`](cmd-video.md#vid-env), [`vid.eye`](cmd-video.md#vid-eye).

## vid.env

```text
vid.env ch=WHOLE
```

Let notes shape layer opacity. Pick a track in Notes From (layer 1).

Table: Arguments of vid.env

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.echo`](cmd-video.md#vid-echo), [`vid.echoMix`](cmd-video.md#vid-echomix), [`vid.eye`](cmd-video.md#vid-eye), [`vid.fader`](cmd-video.md#vid-fader).

## vid.eye

```text
vid.eye ch=WHOLE value=NUMBER
```

Move the camera closer to exaggerate perspective (layer 1).

Table: Arguments of vid.eye

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.echoMix`](cmd-video.md#vid-echomix), [`vid.env`](cmd-video.md#vid-env), [`vid.fader`](cmd-video.md#vid-fader), [`vid.findClip`](cmd-video.md#vid-findclip).

## vid.fader

```text
vid.fader ch=WHOLE value=NUMBER
```

Set the opacity of this layer (layer 1).

Table: Arguments of vid.fader

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.env`](cmd-video.md#vid-env), [`vid.eye`](cmd-video.md#vid-eye), [`vid.findClip`](cmd-video.md#vid-findclip), [`vid.font`](cmd-video.md#vid-font).

## vid.findClip

```text
vid.findClip k=WHOLE ch=WHOLE
```

Go to this appearance in Sequence.

Table: Arguments of vid.findClip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.eye`](cmd-video.md#vid-eye), [`vid.fader`](cmd-video.md#vid-fader), [`vid.font`](cmd-video.md#vid-font), [`vid.fps`](cmd-video.md#vid-fps).

## vid.font

```text
vid.font ch=WHOLE value=WHOLE
```

The typeface WORDS is set in (layer 1).

Table: Arguments of vid.font

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.fader`](cmd-video.md#vid-fader), [`vid.findClip`](cmd-video.md#vid-findclip), [`vid.fps`](cmd-video.md#vid-fps), [`vid.from`](cmd-video.md#vid-from).

## vid.fps

```text
vid.fps value=WHOLE
```

The chip's frame rate. 25 in Europe, with more cycles a frame.

Table: Arguments of vid.fps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.findClip`](cmd-video.md#vid-findclip), [`vid.font`](cmd-video.md#vid-font), [`vid.from`](cmd-video.md#vid-from), [`vid.full`](cmd-video.md#vid-full).

## vid.from

```text
vid.from ch=WHOLE value=WHOLE
```

Choose which track plays this layer (layer 1).

Table: Arguments of vid.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.font`](cmd-video.md#vid-font), [`vid.fps`](cmd-video.md#vid-fps), [`vid.full`](cmd-video.md#vid-full), [`vid.fullOff`](cmd-video.md#vid-fulloff).

## vid.full

```text
vid.full
```

The picture alone, filling the screen. Escape leaves (F).

See also: [`vid.fps`](cmd-video.md#vid-fps), [`vid.from`](cmd-video.md#vid-from), [`vid.fullOff`](cmd-video.md#vid-fulloff), [`vid.fx`](cmd-video.md#vid-fx).

## vid.fullOff

```text
vid.fullOff
```

Back to the VID page (ESC).

See also: [`vid.from`](cmd-video.md#vid-from), [`vid.full`](cmd-video.md#vid-full), [`vid.fx`](cmd-video.md#vid-fx), [`vid.gen`](cmd-video.md#vid-gen).

## vid.fx

```text
vid.fx ch=WHOLE value=WHOLE
```

Apply a picture effect to this layer (layer 1).

Table: Arguments of vid.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.full`](cmd-video.md#vid-full), [`vid.fullOff`](cmd-video.md#vid-fulloff), [`vid.gen`](cmd-video.md#vid-gen), [`vid.generatorName`](cmd-video.md#vid-generatorname).

## vid.gen

```text
vid.gen ch=WHOLE value=WHOLE
```

What the layer draws between scene changes (layer 1).

Table: Arguments of vid.gen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.fullOff`](cmd-video.md#vid-fulloff), [`vid.fx`](cmd-video.md#vid-fx), [`vid.generatorName`](cmd-video.md#vid-generatorname), [`vid.independent`](cmd-video.md#vid-independent).

## vid.generatorName

```text
vid.generatorName generator=WHOLE value=TEXT
```

Rename this scene everywhere it appears.

Table: Arguments of vid.generatorName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `generator` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.fx`](cmd-video.md#vid-fx), [`vid.gen`](cmd-video.md#vid-gen), [`vid.independent`](cmd-video.md#vid-independent), [`vid.join`](cmd-video.md#vid-join).

## vid.independent

```text
vid.independent k=WHOLE
```

Copy this scene for this clip only, keeping the timing and wipe.

Table: Arguments of vid.independent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.gen`](cmd-video.md#vid-gen), [`vid.generatorName`](cmd-video.md#vid-generatorname), [`vid.join`](cmd-video.md#vid-join), [`vid.kara`](cmd-video.md#vid-kara).

## vid.join

```text
vid.join k=WHOLE value=WHOLE [beats=WHOLE]
```

Cut, dissolve or wipe from the previous scene on this layer.

Table: Arguments of vid.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `beats` | whole number | No |  |  |  |

See also: [`vid.generatorName`](cmd-video.md#vid-generatorname), [`vid.independent`](cmd-video.md#vid-independent), [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaBars`](cmd-video.md#vid-karabars).

## vid.kara

```text
vid.kara
```

The singer's lines over the picture, sung a syllable at a time.

See also: [`vid.independent`](cmd-video.md#vid-independent), [`vid.join`](cmd-video.md#vid-join), [`vid.karaBars`](cmd-video.md#vid-karabars), [`vid.karaFrom`](cmd-video.md#vid-karafrom).

## vid.karaBars

```text
vid.karaBars
```

The singer's notes as bars by pitch, over the lines.

See also: [`vid.join`](cmd-video.md#vid-join), [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaFrom`](cmd-video.md#vid-karafrom), [`vid.karaSing`](cmd-video.md#vid-karasing).

## vid.karaFrom

```text
vid.karaFrom value=WHOLE
```

The track whose words the lines show.

Table: Arguments of vid.karaFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.kara`](cmd-video.md#vid-kara), [`vid.karaBars`](cmd-video.md#vid-karabars), [`vid.karaSing`](cmd-video.md#vid-karasing), [`vid.knob`](cmd-video.md#vid-knob).

## vid.karaSing

```text
vid.karaSing
```

Sing into the microphone: your pitch as a line on the bars, and a score.

See also: [`vid.karaBars`](cmd-video.md#vid-karabars), [`vid.karaFrom`](cmd-video.md#vid-karafrom), [`vid.knob`](cmd-video.md#vid-knob), [`vid.layer`](cmd-video.md#vid-layer).

## vid.knob

```text
vid.knob ch=WHOLE j=WHOLE value=NUMBER
```

How the words move (layer 1).

Table: Arguments of vid.knob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `j` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.karaFrom`](cmd-video.md#vid-karafrom), [`vid.karaSing`](cmd-video.md#vid-karasing), [`vid.layer`](cmd-video.md#vid-layer), [`vid.level`](cmd-video.md#vid-level).

## vid.layer

```text
vid.layer ch=WHOLE [slot=WHOLE] [generator=WHOLE]
```

Layer default.

Table: Arguments of vid.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |
| `generator` | whole number | No |  |  |  |

See also: [`vid.karaSing`](cmd-video.md#vid-karasing), [`vid.knob`](cmd-video.md#vid-knob), [`vid.level`](cmd-video.md#vid-level), [`vid.libCat`](cmd-video.md#vid-libcat).

## vid.level

```text
vid.level ch=WHOLE
```

Let track loudness control layer opacity (layer 1).

Table: Arguments of vid.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.knob`](cmd-video.md#vid-knob), [`vid.layer`](cmd-video.md#vid-layer), [`vid.libCat`](cmd-video.md#vid-libcat), [`vid.libKind`](cmd-video.md#vid-libkind).

## vid.libCat

```text
vid.libCat k=WHOLE value=TEXT
```

Its number in the film library's catalogue.

Table: Arguments of vid.libCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.layer`](cmd-video.md#vid-layer), [`vid.level`](cmd-video.md#vid-level), [`vid.libKind`](cmd-video.md#vid-libkind), [`vid.libLen`](cmd-video.md#vid-liblen).

## vid.libKind

```text
vid.libKind value=WHOLE
```

Show films, clip art or photos.

Table: Arguments of vid.libKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.level`](cmd-video.md#vid-level), [`vid.libCat`](cmd-video.md#vid-libcat), [`vid.libLen`](cmd-video.md#vid-liblen), [`vid.libLicence`](cmd-video.md#vid-liblicence).

## vid.libLen

```text
vid.libLen value=WHOLE
```

How many of its 64 frames the film brings. MOST: what fits.

Table: Arguments of vid.libLen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.libCat`](cmd-video.md#vid-libcat), [`vid.libKind`](cmd-video.md#vid-libkind), [`vid.libLicence`](cmd-video.md#vid-liblicence), [`vid.libName`](cmd-video.md#vid-libname).

## vid.libLicence

```text
vid.libLicence k=WHOLE value=TEXT
```

Whose it is, and how it may be used.

Table: Arguments of vid.libLicence

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.libKind`](cmd-video.md#vid-libkind), [`vid.libLen`](cmd-video.md#vid-liblen), [`vid.libName`](cmd-video.md#vid-libname), [`vid.libNote`](cmd-video.md#vid-libnote).

## vid.libName

```text
vid.libName k=WHOLE value=TEXT
```

The film's name in the library. Kept on this machine.

Table: Arguments of vid.libName

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.libLen`](cmd-video.md#vid-liblen), [`vid.libLicence`](cmd-video.md#vid-liblicence), [`vid.libNote`](cmd-video.md#vid-libnote), [`vid.libOpen`](cmd-video.md#vid-libopen).

## vid.libNote

```text
vid.libNote k=WHOLE value=TEXT
```

What the film is, in your words. Kept on this machine.

Table: Arguments of vid.libNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.libLicence`](cmd-video.md#vid-liblicence), [`vid.libName`](cmd-video.md#vid-libname), [`vid.libOpen`](cmd-video.md#vid-libopen), [`vid.libPick`](cmd-video.md#vid-libpick).

## vid.libOpen

```text
vid.libOpen value=WHOLE
```

The film library.

Table: Arguments of vid.libOpen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.libName`](cmd-video.md#vid-libname), [`vid.libNote`](cmd-video.md#vid-libnote), [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libPut`](cmd-video.md#vid-libput).

## vid.libPick

```text
vid.libPick k=WHOLE
```

A film from the library: its note and where it came from below.

Table: Arguments of vid.libPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.libNote`](cmd-video.md#vid-libnote), [`vid.libOpen`](cmd-video.md#vid-libopen), [`vid.libPut`](cmd-video.md#vid-libput), [`vid.libSlot`](cmd-video.md#vid-libslot).

## vid.libPut

```text
vid.libPut
```

The film into clip slot 1, its note and source with it.

See also: [`vid.libOpen`](cmd-video.md#vid-libopen), [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.libTitle`](cmd-video.md#vid-libtitle).

## vid.libSlot

```text
vid.libSlot value=WHOLE
```

The clip slot the film goes into.

Table: Arguments of vid.libSlot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.libPick`](cmd-video.md#vid-libpick), [`vid.libPut`](cmd-video.md#vid-libput), [`vid.libTitle`](cmd-video.md#vid-libtitle), [`vid.libYear`](cmd-video.md#vid-libyear).

## vid.libTitle

```text
vid.libTitle k=WHOLE value=TEXT
```

The film it came from. Kept on this machine.

Table: Arguments of vid.libTitle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.libPut`](cmd-video.md#vid-libput), [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.libYear`](cmd-video.md#vid-libyear), [`vid.look`](cmd-video.md#vid-look).

## vid.libYear

```text
vid.libYear k=WHOLE value=TEXT
```

When the film was made. Kept on this machine.

Table: Arguments of vid.libYear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.libSlot`](cmd-video.md#vid-libslot), [`vid.libTitle`](cmd-video.md#vid-libtitle), [`vid.look`](cmd-video.md#vid-look), [`vid.loopA`](cmd-video.md#vid-loopa).

## vid.look

```text
vid.look ch=WHOLE value=WHOLE
```

How WORDS is finished. Chrome, airbrushed, neon or flat (layer 1).

Table: Arguments of vid.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.libTitle`](cmd-video.md#vid-libtitle), [`vid.libYear`](cmd-video.md#vid-libyear), [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.loopB`](cmd-video.md#vid-loopb).

## vid.loopA

```text
vid.loopA ch=WHOLE value=NUMBER
```

The clip's loop starts at this frame (layer 1).

Table: Arguments of vid.loopA

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.libYear`](cmd-video.md#vid-libyear), [`vid.look`](cmd-video.md#vid-look), [`vid.loopB`](cmd-video.md#vid-loopb), [`vid.mangle`](cmd-video.md#vid-mangle).

## vid.loopB

```text
vid.loopB ch=WHOLE value=NUMBER
```

The clip's loop ends at this frame. 0 is its end (layer 1).

Table: Arguments of vid.loopB

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.look`](cmd-video.md#vid-look), [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.mangle`](cmd-video.md#vid-mangle), [`vid.more`](cmd-video.md#vid-more).

## vid.mangle

```text
vid.mangle [k=WHOLE] [value=WHOLE] [reset=WHOLE] [stride=WHOLE] [alternate=WHOLE] [flip=WHOLE] [rate=WHOLE] [offset=WHOLE] [repeat=WHOLE] [reverse=WHOLE] [hold=WHOLE] [mirror=WHOLE] [crop=WHOLE] [cycle=WHOLE] [bypass=WHOLE]
```

Change this clip without editing its scene. Timing uses sixteenths.

Table: Arguments of vid.mangle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `value` | whole number | No |  |  |  |
| `reset` | whole number | No |  |  |  |
| `stride` | whole number | No |  |  |  |
| `alternate` | whole number | No |  |  |  |
| `flip` | whole number | No |  |  |  |
| `rate` | whole number | No |  |  |  |
| `offset` | whole number | No |  |  |  |
| `repeat` | whole number | No |  |  |  |
| `reverse` | whole number | No |  |  |  |
| `hold` | whole number | No |  |  |  |
| `mirror` | whole number | No |  |  |  |
| `crop` | whole number | No |  |  |  |
| `cycle` | whole number | No |  |  |  |
| `bypass` | whole number | No |  |  |  |

See also: [`vid.loopA`](cmd-video.md#vid-loopa), [`vid.loopB`](cmd-video.md#vid-loopb), [`vid.more`](cmd-video.md#vid-more), [`vid.mute`](cmd-video.md#vid-mute).

## vid.more

```text
vid.more
```

Clip storage, cue list, generator settings and broadcast tools.

See also: [`vid.loopB`](cmd-video.md#vid-loopb), [`vid.mangle`](cmd-video.md#vid-mangle), [`vid.mute`](cmd-video.md#vid-mute), [`vid.photoCat`](cmd-video.md#vid-photocat).

## vid.mute

```text
vid.mute ch=WHOLE
```

Hide this picture and keep the fader setting (layer 1).

Table: Arguments of vid.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.mangle`](cmd-video.md#vid-mangle), [`vid.more`](cmd-video.md#vid-more), [`vid.photoCat`](cmd-video.md#vid-photocat), [`vid.photoPaint`](cmd-video.md#vid-photopaint).

## vid.photoCat

```text
vid.photoCat value=WHOLE
```

Which of the photo disk's drawers is shown.

Table: Arguments of vid.photoCat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.more`](cmd-video.md#vid-more), [`vid.mute`](cmd-video.md#vid-mute), [`vid.photoPaint`](cmd-video.md#vid-photopaint), [`vid.photoPick`](cmd-video.md#vid-photopick).

## vid.photoPaint

```text
vid.photoPaint
```

The photo to PAINT's PHOTO panel, for slot 1: KEEP stores it.

See also: [`vid.mute`](cmd-video.md#vid-mute), [`vid.photoCat`](cmd-video.md#vid-photocat), [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.photoPut`](cmd-video.md#vid-photoput).

## vid.photoPick

```text
vid.photoPick k=WHOLE
```

A stock photo: its card below. Put it in a slot, or retouch it in PAINT.

Table: Arguments of vid.photoPick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.photoCat`](cmd-video.md#vid-photocat), [`vid.photoPaint`](cmd-video.md#vid-photopaint), [`vid.photoPut`](cmd-video.md#vid-photoput), [`vid.ping`](cmd-video.md#vid-ping).

## vid.photoPut

```text
vid.photoPut
```

The photo as a picture in clip slot 1, its card with it.

See also: [`vid.photoPaint`](cmd-video.md#vid-photopaint), [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.ping`](cmd-video.md#vid-ping), [`vid.place`](cmd-video.md#vid-place).

## vid.ping

```text
vid.ping ch=WHOLE
```

The clip's loop runs back and forth (layer 1).

Table: Arguments of vid.ping

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.photoPick`](cmd-video.md#vid-photopick), [`vid.photoPut`](cmd-video.md#vid-photoput), [`vid.place`](cmd-video.md#vid-place), [`vid.preset`](cmd-video.md#vid-preset).

## vid.place

```text
vid.place [backdrop=TEXT] ch=WHOLE bar=WHOLE [slot=WHOLE] [generator=WHOLE]
```

Place scene.

Table: Arguments of vid.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `backdrop` | string | No |  |  |  |
| `ch` | whole number | Yes |  |  |  |
| `bar` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |
| `generator` | whole number | No |  |  |  |

See also: [`vid.photoPut`](cmd-video.md#vid-photoput), [`vid.ping`](cmd-video.md#vid-ping), [`vid.preset`](cmd-video.md#vid-preset), [`vid.previewLoop`](cmd-video.md#vid-previewloop).

## vid.preset

```text
vid.preset ch=WHOLE k=WHOLE
```

The source set as POP (layer 1).

Table: Arguments of vid.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.ping`](cmd-video.md#vid-ping), [`vid.place`](cmd-video.md#vid-place), [`vid.previewLoop`](cmd-video.md#vid-previewloop), [`vid.previewMix`](cmd-video.md#vid-previewmix).

## vid.previewLoop

```text
vid.previewLoop [backdrop=TEXT] [slot=WHOLE] [generator=WHOLE] [k=WHOLE] [value=WHOLE] [before=WHOLE]
```

Loop up to four seconds from the selected cut or ruler.

Table: Arguments of vid.previewLoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `backdrop` | string | No |  |  |  |
| `slot` | whole number | No |  |  |  |
| `generator` | whole number | No |  |  |  |
| `k` | whole number | No |  |  |  |
| `value` | whole number | No |  |  |  |
| `before` | whole number | No |  |  |  |

See also: [`vid.place`](cmd-video.md#vid-place), [`vid.preset`](cmd-video.md#vid-preset), [`vid.previewMix`](cmd-video.md#vid-previewmix), [`vid.prog`](cmd-video.md#vid-prog).

## vid.previewMix

```text
vid.previewMix
```

Try this scene with all layers at the chosen bar. Switch off to see it alone.

See also: [`vid.preset`](cmd-video.md#vid-preset), [`vid.previewLoop`](cmd-video.md#vid-previewloop), [`vid.prog`](cmd-video.md#vid-prog), [`vid.pulse`](cmd-video.md#vid-pulse).

## vid.prog

```text
vid.prog ch=WHOLE value=WHOLE
```

Which of the song's picture designs the USER source draws (layer 1).

Table: Arguments of vid.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.previewLoop`](cmd-video.md#vid-previewloop), [`vid.previewMix`](cmd-video.md#vid-previewmix), [`vid.pulse`](cmd-video.md#vid-pulse), [`vid.r`](cmd-video.md#vid-r).

## vid.pulse

```text
vid.pulse value=WHOLE
```

A soft swell of light on the beat. Never a flash, at most 3 a second.

Table: Arguments of vid.pulse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.previewMix`](cmd-video.md#vid-previewmix), [`vid.prog`](cmd-video.md#vid-prog), [`vid.r`](cmd-video.md#vid-r), [`vid.random`](cmd-video.md#vid-random).

## vid.r

```text
vid.r ch=WHOLE value=NUMBER
```

Frames from the note's end to nothing (layer 1).

Table: Arguments of vid.r

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.prog`](cmd-video.md#vid-prog), [`vid.pulse`](cmd-video.md#vid-pulse), [`vid.random`](cmd-video.md#vid-random), [`vid.render`](cmd-video.md#vid-render).

## vid.random

```text
vid.random ch=WHOLE
```

New settings and seed, within sensible limits (layer 1).

Table: Arguments of vid.random

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.pulse`](cmd-video.md#vid-pulse), [`vid.r`](cmd-video.md#vid-r), [`vid.render`](cmd-video.md#vid-render), [`vid.rotX`](cmd-video.md#vid-rotx).

## vid.render

```text
vid.render
```

The song and its picture as a film file, from the first bar to the last.

See also: [`vid.r`](cmd-video.md#vid-r), [`vid.random`](cmd-video.md#vid-random), [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotY`](cmd-video.md#vid-roty).

## vid.rotX

```text
vid.rotX ch=WHOLE value=NUMBER
```

Rotation around X: tilts toward or away from you, in degrees (layer 1).

Table: Arguments of vid.rotX

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.random`](cmd-video.md#vid-random), [`vid.render`](cmd-video.md#vid-render), [`vid.rotY`](cmd-video.md#vid-roty), [`vid.rotZ`](cmd-video.md#vid-rotz).

## vid.rotY

```text
vid.rotY ch=WHOLE value=NUMBER
```

Rotation around Y: turns left or right, in degrees (layer 1).

Table: Arguments of vid.rotY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.render`](cmd-video.md#vid-render), [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.s`](cmd-video.md#vid-s).

## vid.rotZ

```text
vid.rotZ ch=WHOLE value=NUMBER
```

Rotation around Z: spins on the screen, in degrees (layer 1).

Table: Arguments of vid.rotZ

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.rotX`](cmd-video.md#vid-rotx), [`vid.rotY`](cmd-video.md#vid-roty), [`vid.s`](cmd-video.md#vid-s), [`vid.saveVariation`](cmd-video.md#vid-savevariation).

## vid.s

```text
vid.s ch=WHOLE value=NUMBER
```

Set layer opacity while a note is held (layer 1).

Table: Arguments of vid.s

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.rotY`](cmd-video.md#vid-roty), [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.saveVariation`](cmd-video.md#vid-savevariation), [`vid.scan`](cmd-video.md#vid-scan).

## vid.saveVariation

```text
vid.saveVariation k=WHOLE
```

Give this clip its own scene. New appearances start with these Mangle settings.

Table: Arguments of vid.saveVariation

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.rotZ`](cmd-video.md#vid-rotz), [`vid.s`](cmd-video.md#vid-s), [`vid.scan`](cmd-video.md#vid-scan), [`vid.scenes`](cmd-video.md#vid-scenes).

## vid.scan

```text
vid.scan value=NUMBER
```

The odd lines darkened, as a tube shows them.

Table: Arguments of vid.scan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`vid.s`](cmd-video.md#vid-s), [`vid.saveVariation`](cmd-video.md#vid-savevariation), [`vid.scenes`](cmd-video.md#vid-scenes), [`vid.screen`](cmd-video.md#vid-screen).

## vid.scenes

```text
vid.scenes
```

Open a picture or start a new scene.

See also: [`vid.saveVariation`](cmd-video.md#vid-savevariation), [`vid.scan`](cmd-video.md#vid-scan), [`vid.screen`](cmd-video.md#vid-screen), [`vid.scrub`](cmd-video.md#vid-scrub).

## vid.screen

```text
vid.screen value=WHOLE
```

How the picture is drawn. Square pixels, smoothed, or with a TV's lines.

Table: Arguments of vid.screen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.scan`](cmd-video.md#vid-scan), [`vid.scenes`](cmd-video.md#vid-scenes), [`vid.scrub`](cmd-video.md#vid-scrub), [`vid.seed`](cmd-video.md#vid-seed).

## vid.scrub

```text
vid.scrub step=WHOLE
```

Drag to inspect a clean frame, Smear and Stutter wait for playback.

Table: Arguments of vid.scrub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  |  |

See also: [`vid.scenes`](cmd-video.md#vid-scenes), [`vid.screen`](cmd-video.md#vid-screen), [`vid.seed`](cmd-video.md#vid-seed), [`vid.sel`](cmd-video.md#vid-sel).

## vid.seed

```text
vid.seed ch=WHOLE value=NUMBER
```

The generator's seed, which sets its colours and shapes (layer 1).

Table: Arguments of vid.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.screen`](cmd-video.md#vid-screen), [`vid.scrub`](cmd-video.md#vid-scrub), [`vid.sel`](cmd-video.md#vid-sel), [`vid.showMusic`](cmd-video.md#vid-showmusic).

## vid.sel

```text
vid.sel ch=WHOLE
```

Show the layer settings (layer 1).

Table: Arguments of vid.sel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.scrub`](cmd-video.md#vid-scrub), [`vid.seed`](cmd-video.md#vid-seed), [`vid.showMusic`](cmd-video.md#vid-showmusic), [`vid.snapshot`](cmd-video.md#vid-snapshot).

## vid.showMusic

```text
vid.showMusic
```

Show the music above the layers to line up cuts with notes.

See also: [`vid.seed`](cmd-video.md#vid-seed), [`vid.sel`](cmd-video.md#vid-sel), [`vid.snapshot`](cmd-video.md#vid-snapshot), [`vid.social`](cmd-video.md#vid-social).

## vid.snapshot

```text
vid.snapshot
```

Save a framed PNG cover image for YouTube, Reels, or album art.

See also: [`vid.sel`](cmd-video.md#vid-sel), [`vid.showMusic`](cmd-video.md#vid-showmusic), [`vid.social`](cmd-video.md#vid-social), [`vid.solo`](cmd-video.md#vid-solo).

## vid.social

```text
vid.social format=TEXT
```

Frame the picture wide, tall or square for where the video is going.

Table: Arguments of vid.social

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `format` | string | Yes |  |  |  |

See also: [`vid.showMusic`](cmd-video.md#vid-showmusic), [`vid.snapshot`](cmd-video.md#vid-snapshot), [`vid.solo`](cmd-video.md#vid-solo), [`vid.source`](cmd-video.md#vid-source).

## vid.solo

```text
vid.solo ch=WHOLE
```

Show only the layers with Solo on (layer 1).

Table: Arguments of vid.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.snapshot`](cmd-video.md#vid-snapshot), [`vid.social`](cmd-video.md#vid-social), [`vid.source`](cmd-video.md#vid-source), [`vid.speed`](cmd-video.md#vid-speed).

## vid.source

```text
vid.source ch=WHOLE
```

Open settings and presets for WORDS (layer 1).

Table: Arguments of vid.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |

See also: [`vid.social`](cmd-video.md#vid-social), [`vid.solo`](cmd-video.md#vid-solo), [`vid.speed`](cmd-video.md#vid-speed), [`vid.text`](cmd-video.md#vid-text).

## vid.speed

```text
vid.speed ch=WHOLE value=NUMBER
```

How fast the generator moves. 64 is its own speed (layer 1).

Table: Arguments of vid.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.solo`](cmd-video.md#vid-solo), [`vid.source`](cmd-video.md#vid-source), [`vid.text`](cmd-video.md#vid-text), [`vid.timeMenu`](cmd-video.md#vid-timemenu).

## vid.text

```text
vid.text ch=WHOLE value=TEXT
```

Words to show. / starts line 2. Empty: the words a track sings (layer 1).

Table: Arguments of vid.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`vid.source`](cmd-video.md#vid-source), [`vid.speed`](cmd-video.md#vid-speed), [`vid.timeMenu`](cmd-video.md#vid-timemenu), [`vid.timeZoom`](cmd-video.md#vid-timezoom).

## vid.timeMenu

```text
vid.timeMenu
```

Choose how many bars to show.

See also: [`vid.speed`](cmd-video.md#vid-speed), [`vid.text`](cmd-video.md#vid-text), [`vid.timeZoom`](cmd-video.md#vid-timezoom), [`vid.title`](cmd-video.md#vid-title).

## vid.timeZoom

```text
vid.timeZoom bars=WHOLE [k=WHOLE]
```

Zoom around the selected cue or preview. Fit shows the whole sequence.

Table: Arguments of vid.timeZoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | whole number | Yes |  |  |  |
| `k` | whole number | No |  |  |  |

See also: [`vid.text`](cmd-video.md#vid-text), [`vid.timeMenu`](cmd-video.md#vid-timemenu), [`vid.title`](cmd-video.md#vid-title), [`vid.titleCard`](cmd-video.md#vid-titlecard).

## vid.title

```text
vid.title text=TEXT font=TEXT look=TEXT speed=WHOLE knobs=LIST [seed=WHOLE]
```

Save a title in Scenes. Use a slash for a second line.

Table: Arguments of vid.title

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  |  |
| `font` | string | Yes |  |  |  |
| `look` | string | Yes |  |  |  |
| `speed` | whole number | Yes |  |  |  |
| `knobs` | list | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`vid.timeMenu`](cmd-video.md#vid-timemenu), [`vid.timeZoom`](cmd-video.md#vid-timezoom), [`vid.titleCard`](cmd-video.md#vid-titlecard), [`vid.trails`](cmd-video.md#vid-trails).

## vid.titleCard

```text
vid.titleCard
```

Overlay song title, key, and BPM inside the social video frame.

See also: [`vid.timeZoom`](cmd-video.md#vid-timezoom), [`vid.title`](cmd-video.md#vid-title), [`vid.trails`](cmd-video.md#vid-trails), [`vid.trig`](cmd-video.md#vid-trig).

## vid.trails

```text
vid.trails value=NUMBER
```

How much of the last picture stays, fading: movement smears.

Table: Arguments of vid.trails

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`vid.title`](cmd-video.md#vid-title), [`vid.titleCard`](cmd-video.md#vid-titlecard), [`vid.trig`](cmd-video.md#vid-trig), [`vid.view`](cmd-video.md#vid-view).

## vid.trig

```text
vid.trig ch=WHOLE value=WHOLE
```

Starts the envelope on notes, or on syllables too (layer 1).

Table: Arguments of vid.trig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.titleCard`](cmd-video.md#vid-titlecard), [`vid.trails`](cmd-video.md#vid-trails), [`vid.view`](cmd-video.md#vid-view), [`vid.visible`](cmd-video.md#vid-visible).

## vid.view

```text
vid.view value=WHOLE
```

Choose a video view.

Table: Arguments of vid.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.trails`](cmd-video.md#vid-trails), [`vid.trig`](cmd-video.md#vid-trig), [`vid.visible`](cmd-video.md#vid-visible), [`vid.wide`](cmd-video.md#vid-wide).

## vid.visible

```text
vid.visible ch=WHOLE on=WHOLE
```

Hide this layer and keep its opacity.

Table: Arguments of vid.visible

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `on` | whole number | Yes |  |  |  |

See also: [`vid.trig`](cmd-video.md#vid-trig), [`vid.view`](cmd-video.md#vid-view), [`vid.wide`](cmd-video.md#vid-wide), [`vid.wipeFam`](cmd-video.md#vid-wipefam).

## vid.wide

```text
vid.wide value=WHOLE
```

320 by 200, or WIDE 384 by 216. WIDE takes STUTTER's memory.

Table: Arguments of vid.wide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.view`](cmd-video.md#vid-view), [`vid.visible`](cmd-video.md#vid-visible), [`vid.wipeFam`](cmd-video.md#vid-wipefam), [`vid.wipePage`](cmd-video.md#vid-wipepage).

## vid.wipeFam

```text
vid.wipeFam value=WHOLE
```

Which family of wipes the sheet shows.

Table: Arguments of vid.wipeFam

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.visible`](cmd-video.md#vid-visible), [`vid.wide`](cmd-video.md#vid-wide), [`vid.wipePage`](cmd-video.md#vid-wipepage), [`vid.wipeSheet`](cmd-video.md#vid-wipesheet).

## vid.wipePage

```text
vid.wipePage value=WHOLE
```

A page of the family's wipes.

Table: Arguments of vid.wipePage

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.wide`](cmd-video.md#vid-wide), [`vid.wipeFam`](cmd-video.md#vid-wipefam), [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.wipeTry`](cmd-video.md#vid-wipetry).

## vid.wipeSheet

```text
vid.wipeSheet k=WHOLE
```

Pick cue 1's wipe from the sheet.

Table: Arguments of vid.wipeSheet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`vid.wipeFam`](cmd-video.md#vid-wipefam), [`vid.wipePage`](cmd-video.md#vid-wipepage), [`vid.wipeTry`](cmd-video.md#vid-wipetry), [`vid.wprog`](cmd-video.md#vid-wprog).

## vid.wipeTry

```text
vid.wipeTry value=WHOLE [k=WHOLE]
```

Run LEFT once on the picture.

Table: Arguments of vid.wipeTry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |
| `k` | whole number | No |  |  |  |

See also: [`vid.wipePage`](cmd-video.md#vid-wipepage), [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.wprog`](cmd-video.md#vid-wprog), [`vid.x`](cmd-video.md#vid-x).

## vid.wprog

```text
vid.wprog ch=WHOLE value=WHOLE
```

The wipe design a cue's ITS OWN wipe uses, or none (layer 1).

Table: Arguments of vid.wprog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`vid.wipeSheet`](cmd-video.md#vid-wipesheet), [`vid.wipeTry`](cmd-video.md#vid-wipetry), [`vid.x`](cmd-video.md#vid-x), [`vid.y`](cmd-video.md#vid-y).

## vid.x

```text
vid.x ch=WHOLE value=NUMBER
```

Move the layer left or right in pixels (layer 1).

Table: Arguments of vid.x

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.wipeTry`](cmd-video.md#vid-wipetry), [`vid.wprog`](cmd-video.md#vid-wprog), [`vid.y`](cmd-video.md#vid-y), [`vid.zoom`](cmd-video.md#vid-zoom).

## vid.y

```text
vid.y ch=WHOLE value=NUMBER
```

Move the layer up or down in pixels (layer 1).

Table: Arguments of vid.y

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.wprog`](cmd-video.md#vid-wprog), [`vid.x`](cmd-video.md#vid-x), [`vid.zoom`](cmd-video.md#vid-zoom).

## vid.zoom

```text
vid.zoom ch=WHOLE value=NUMBER
```

Scale the layer around its centre (layer 1).

Table: Arguments of vid.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `ch` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`vid.x`](cmd-video.md#vid-x), [`vid.y`](cmd-video.md#vid-y).
