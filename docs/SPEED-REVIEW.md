# STELLATE 88 — where the page loses time

**The gesture I expect to feel worst is zooming the song while it plays, particularly with Movement open.** Every accepted zoom can reconstruct the arrangement, its controls and its pictures, while another canvas the size of the display is cleared and drawn alongside it. The next zoom can do all that again before the person has taken their fingers off the trackpad.

Opening a rack is my candidate for the longest individual click. Typing the first search is my candidate for the worst unexpected pause.

I would fix the first four findings before spending more time on the audio engine.

## What I checked

I followed the handlers, document changes, engine bridge, drawing functions, deferred callbacks and persistence code. I also counted the contents of shipped songs, catalogues, scripts and manual files.

I used `ui/songs/band-afrobeat.json` as a real example throughout.

| Quantity | Count |
|---|---:|
| Song file | 335,861 bytes |
| Tracks | 8 |
| Sections | 22 |
| Bars | 88 |
| Patterns | 93 |
| Notes | 1,624 |
| Objects and arrays in the file | 5,773 |
| Properties and array entries | 49,034 |

The live document can be bigger after migration and filling defaults.

For the display arithmetic I used the 3008 × 1692 window described in `docs/SOUND-BUFFER.md:47`, at 2× resolution. An ordinary RGBA canvas that size represents **81.4 MB**. I use 60 events or frames per second where indicated.

**Checked** below means I verified the path in the source or counted the data. **Estimated** means arithmetic from that path. The ranking and perceived delays are inferences. I did not run the application or measure Safari. Canvas byte counts describe the size of the surfaces being worked on. Safari can optimize clears, allocation and compositing, so these are not measurements of memory bandwidth.

The distinction matters now. `ui/sound-ahead.js:85–98,166–176` and `docs/SOUND-BUFFER.md:21–34` describe the new separation. Automatic playback can have 40 ms prepared, falling to 10 ms under the hand. A 20 ms page stop can still make a fader, playhead or note feel dreadful even when the Worker keeps the sound continuous.

---

## 1. Zoom keeps throwing the entire arrangement away

**Potential saving — very high, repeated throughout the gesture.**

`ui/kit/pinch.js:35–65,139–144`  
`ui/surface-bars.js:16–41,54–63`  
`ui/surface.js:256–273,645–675`  
`ui/daw-tracks.js:521–571,580–636`  
`ui/daw.js:658–684`

**Checked.** Safari's pinch handling already combines motion through animation frames. The expensive part comes afterwards.

The zoom calculates the new bar width and anchor, calls `draw()`, enters `g.keep()`, then calls `arrange()`. That function destroys the previous track canvases and constructs the following again.

- Every track header, including its controls and meters.
- Every full and empty clip button across the song.
- Every track picture, bus row, ruler and open automation row.
- The scroll container itself.

`replaceChildren()` installs the result. The code restores scrolling, measures row geometry and restores keyboard focus. `g.keep()` searches for scrollable elements across the document before and after the operation.

There is further duplication. Both `cells()` and `draw()` independently obtain the clips for each track. Empty cells are discovered by checking each section against the clip list. Clip names are accumulated before the visibility rejection and fitted afterwards, including names outside the drawing window.

**Estimated cost.** With 2,400 CSS pixels available for the timeline and the existing 600-pixel margins at each side, eight ordinary tracks need:

`8 × 3,600 × 60 × 4 × 4 = 27.65 MB` of track pictures per zoom frame.

At 60 frames/s that is 1.66 GB/s of logical canvas area, 10,560 clip-button constructions and approximately 960 calls to obtain track clip lists per second. The example excludes the headers, automation, buses and ruler.

A 32-track, 64-section song with one clip per section would build 2,048 buttons and perform 66,560 section/clip intersection checks per reconstruction.

There is also a possible retention problem. `ui/lib/atlas/src/page/stage.js:28–36,55–60` keeps scrolled elements as strong keys in a `Map`. Disconnected ones are removed during scroll restoration. A succession of replaced, scrolled arrangement elements can therefore retain old DOM trees between those cleanups. I checked the reference chain. The amount actually retained needs a heap recording.

**Change.** Keep the arrangement scroll element, headers and rows alive across zoom. Give `arrange()` a geometry update that changes lane width, clip positions and picture contents. Build the clip list once per track per update. Move the visibility check ahead of text fitting, allowing for joined clips.

Use the existing stretch-during-zoom behaviour in `ui/daw-moves.js:177–183` as a precedent. Rebuild structural elements when the music or track structure changes.

**Could break.** The bar under the pointer, keyboard focus, joined clip names, expanded drum rows and selection across sections.

**Measure.** Pinch repeatedly around the middle of the example song. Count `arrange()`, `cells()`, canvas resizes and detached `.surface` elements. The target during a pure zoom is **zero replacement track headers and zero replacement clip buttons**. Check the anchored bar after release.

## 2. Turning one slider repeatedly examines the entire song

**Done.** The song is changed by operations alone, so the store has no deep copy and compares nothing: `Doc.sync` looks only
whether `M.song` is the object that it left there. The bridge walks from the song it sent to the song now and passes by whatever is
the same object, so it reads the path to the change. The invariants of a pattern, a track or a form that is the same object are not
looked at again. A song at rest shares all that no lane has moved. In node, a value of a fader in a song of 32 tracks and 64
sections took 14.4 ms and takes 0.05 ms; what the bridge then sends took 15 ms and takes 0.3 ms. `tests/document-speed.test.mjs`
counts it. In the tests the song is frozen (`S88_FROZEN`): whoever writes in it is told at once. What follows is as it was found.


**Potential saving — very high, increasing with song size.**

`ui/kit/plain.js:48,62–78,176–181`  
`ui/daw-mixer.js:69–75`  
`ui/daw.js:78–83,794`  
`ui/os/app/shell.js:420–440`  
`ui/os/doc/store.js:159–216,540–544`  
`ui/os/doc/ops.js:15,89–104`  
`ui/bridge.js:617–653,681–685`

**Checked.** The slider itself is quite sensible. It updates locally and avoids sending an unchanged value. The document layer makes each changed value expensive.

A normal change reaches `Doc.dispatch()`. Before applying its known operation, that function ordinarily calls `Doc.sync()`, which diffs the complete shadow document against the live song looking for unrelated edits made in place.

The shadow started as a deep copy and is maintained separately. Consequently the identity shortcut in `O.diff()` cannot skip most of the unchanged containers. The operation then gets checked and applied, rules run, and invariants are examined on both documents.

During automation there is additional work. `ownStep()` asks for the song at rest. `ui/daw-rows.js:459–473` starts that calculation with a JSON deep copy of the song whenever the automation hand has entries.

The bridge subsequently discovers what changed again, ordinarily at intervals of at least 50 ms, even if it ultimately sends a single `setValues` entry.

`P.dragging` prevents a considerable amount of page repainting. It does not prevent this document work.

**Estimated cost.** At 60 distinct fader values/s, the example song represents roughly 346,000 container visits and 2.94 million property or array entries examined per second for just one traversal. Object comparison examines keys in both directions. With active automation, the extra deep copy can stringify and parse another approximately 20 MB of song text per second.

**Change.** Make explicit operations the ordinary editing path. Perform legacy in-place synchronization at the boundaries where legacy writers can actually run. There is already a precedent for grouping synchronization in `store.js:488–497`.

Also examine whether `rested()` can start with:

```js
let s = song;
```

`O.apply()` already copies the modified path and shares the rest. Verify the host-operation branches are equally pure before removing the clone.

Do not leave a global synchronization exemption active across pointer events.

**Could break.** Recording arriving between moves, automation returning to the person's value, preview edits, collaboration and old code that still mutates the song directly.

**Measure.** Drag one fader for five seconds with playback stopped, playing and playing with automation. Count root `O.diff()` calls, invariants, `rested()` clones and bridge comparisons. Compare the final document, engine value, Undo result and recorded notes with the original implementation.

## 3. Dragging a note redraws the editor even when the note hasn't moved

**Done.** A hand that has not come to another step, pitch or way of dragging does nothing. Overlaps are looked for in the rows that have
something new, with no strings; one dragged note of 1,000 took 0.78 ms and takes 0.04 ms. The drawing is asked for once a frame, has
only the notes of its own part, and keeps its canvas while the size is the same. The ruler and the loudness are still drawn with it.
Safari has not been measured. What follows is as it was found.


**Potential saving — very high on a large piano roll.**

`ui/kit/hold.js:19–34,67`  
`ui/daw-note-space.js:44`  
`ui/daw-note-hands.js:41–46,74–106`  
`ui/daw-notes.js:149–162,179–245,346–358`  
`ui/os/doc/edits.js:609–644`  
`ui/daw.js:235`

**Checked.** The note editor wisely keeps its preview outside the document until release. However, the drag wrapper calls `o.draw()` on every move, even when the movement handler returns early because the pointer has barely moved.

Once dragging starts, identical snapped positions still go through preview construction. The editor maps the pattern, computes overlaps, copies and filters notes and reconstructs the selected indices.

`E.overlaps()` makes string signatures for the old and new notes, groups pitches, sorts affected rows and repeatedly calls `left.slice(k + 1)` inside a loop.

The draw then recreates the canvas dimensions, draws the grid, notes, ruler and velocity strip. The existing 200-pixel canvas margins limit the backing picture, but many loops still traverse the full pattern and grid. Release commits the operation and schedules the wider repaint.

**Estimated cost.** A 512-note pattern produces 1,536 signature constructions per preview, or 92,160/s at 60 moves. On a non-drum row with 256 surviving notes, the suffix slices alone copy 32,640 references per affected preview, even when overlap checks terminate immediately.

A backed drawing area of 2,400 × 700 plus 20 pixels of ruler and 58 of velocity represents approximately **29.9 MB per redraw**, or 1.79 GB/s at 60 redraws.

**Change.** Let the motion handler report whether the preview actually changed.

```js
move: ev => {
  if (move(ev) !== false) o.draw();
}
```

Return `false` below the movement threshold and when the snapped displacement, pitch, copy mode and constraint mode are unchanged. Combine drawing to once per animation frame, while preserving all brush input samples.

Replace the suffix allocation with indexed iteration.

```js
for (let j = k + 1; j < left.length; ++j) {
  const b = left[j];
  // Existing overlap tests
}
```

Keep the ruler and canvas dimensions unchanged when their geometry is unchanged.

**Could break.** Alt-copy, Shift constraints, note audition, ties, overlapping notes and cancellation by a second finger.

**Measure.** Slowly drag within one grid cell for two seconds, then cross ten cells. Count raw moves, changed previews, overlap calculations and canvas dimension assignments. The first part should require essentially no preview work after the initial press.

## 4. Play and view changes repaint unrelated editors

**Potential saving — high across almost every interaction.**

`ui/daw-bar.js:51–54,83`  
`ui/daw.js:126–138,158,698,736–750`  
`ui/surface.js:28–52,216–245,917–936,1153–1171,1300–1315`  
`ui/surface-places.js:56–82`

**Checked.** Pressing Play dispatches the transport command and calls `paintBar()`.

The entire implementation of `paintBar()` is:

```js
const paintBar = () => U.host();
```

The host is the surface's `repaint()`. It refreshes Finder, reconciles the places and page structure, follows the current selection, preserves scroll and focus, and paints every eligible mounted body. It then updates the bar.

When the engine reports the playing state, the animation loop notices the transition and schedules another general paint. The body paints also schedule a microtask to update the clock, meters and playhead.

The bar itself has a change guard. Much of the surrounding work has already happened by the time that guard helps.

There is a related issue in `shell()`. On leaving an unmapped view it explicitly calls `repaint()` before changing shells. Newly mounted bodies get an initial animation-frame paint and a `ResizeObserver` path that can request another draw at the same size.

**Estimated cost.** Two arrangement passes on the example produce 352 clip buttons and about 55 MB of track pictures at the zoom used above, plus whichever editor is open. Whether both passes reach the display depends on scheduling. The JavaScript construction can still happen twice.

**Change.** Give the DAW a genuine transport-bar callback. On ordinary Play, update the transport controls and let the existing `seen()` path handle clocks, meters and playhead. Request editor repaint explicitly for changes that affect editor contents.

On a shell change, reconcile the necessary state before leaving and draw the destination once its dimensions are known. Suppress duplicate initial paints when the first resize reports the dimensions just drawn.

**Could break.** Stop restoring automation, Remix recording state, borrowed room transports, loop indicators and editors that depend on a song change occurring just before navigation.

**Measure.** Count `repaint()`, `plant()`, `arrange()`, mixer draws and note-editor draws between Play and the first advancing playhead. Repeat for Stop and Classic → Map → Classic. Ordinary Play should require no arrangement construction.

## 5. Movement draws a display-sized picture inside a dock

**Potential saving — exceptionally high when Movement is open.**

`ui/surface.js:304–342`  
`ui/surface-bars.js:16,63`  
`ui/daw-moves.js:51–57,155–185`  
`ui/surface.css:71–74`

**Checked.** `grown.show()` begins with:

```js
const [w, ht] = [innerWidth, innerHeight]
```

It uses those dimensions for a canvas that draws the 74-pixel strip of song material and thin section separators. The surrounding pane clips it. Its `sized()` helper clears the full canvas even when its dimensions haven't changed.

Every displayed wave also gets traced again. The ordinary automation lines already have a useful optimization that stretches them during zoom and rebuilds after 160 ms.

There is an important asymmetry in scrolling.

- Scrolling the song uses native scrolling, and track pictures are redrawn only after crossing the padded drawing boundary.
- Horizontal wheel input over Movement calls `bars.moved(null, ...)`. That redraws every registered bar view, including the entire song arrangement, for each accepted wheel event.

Even ordinary song scrolling enters `g.keep()` when no other bar view needs updating.

**Estimated cost.** The Movement background alone represents 81.4 MB per clear at the stated display size. A 2,400 × 74 strip is 2.84 MB. At 60 updates/s that is a difference of approximately **4.7 GB/s of logical canvas area**, before any wave or arrangement work.

**Change.** Draw the strip in a canvas matching the actual pane and strip height. Draw the separators separately, using narrow positioned elements or the existing lane drawing. Size wave canvases from the pane too.

Route Movement wheel input through the existing song scroller when available. Let its scroll event synchronize the sibling once. Skip `g.keep()` entirely when there is no sibling to draw.

**Could break.** Section alignment between the two panes, animated expansion, vertical clipping, wheel propagation at the ends and split-pane resizing.

**Measure.** Log canvas backing dimensions, cleared area and `arrange()` counts during a horizontal trackpad sweep over each pane. The two directions of scrolling should have comparable costs. Neither should reconstruct the arrangement.

## 6. Opening a rack waits for video and starts another substantial page

**Potential saving — probably the biggest improvement to a single click after launch.**

`ui/surface.js:380–398`  
`ui/room.html:64–113,178–181`  
`ui/daw-rows.js:503–508`  
`ui/room-host.js:61–78`  
`ui/rack-studio.js:516–526,558–580,771–780,1216–1220`  
`tools/targets/web-bundle.mjs:168–181`

**Checked.** Opening the external room creates a fresh iframe. Its startup waits for the parent song's `videoReady()` before borrowing the parent's facilities.

On first use, video setup names 13 scripts. Its loader awaits individual script loads for those outside the deferred module system, plugs in the video engine, establishes the host and may start VSE. Readiness is polled at 50 ms intervals.

The room then examines the parent's exposed objects and properties to support cleanup, loads its common drawing code and styles, waits for icons and rack readiness, and finally mounts the requested room. Rack drawing constructs the panel HTML, binds controls, measures and establishes lamps.

**Counted source sizes.**

| Work | Uncompressed source |
|---|---:|
| Video prerequisites | 477,121 bytes |
| Room drawing list, 119 entries | 2,860,021 bytes |
| Room styles, 48 entries | 324,681 bytes |
| Icons source | 114,013 bytes |

These lists have some overlap. The production bundler combines files, so these are source sizes, not predictions of HTTP request counts. A warm browser cache can save transfers. A fresh iframe still has its own initialization and DOM.

**Change.** Remove video readiness from the common room entrance. Await it when a room actually needs video or prints something into it. Replace the polling loop with the loader's completion promise.

Divide the room drawing list by actual room kind. Load the rack dependencies for a rack and leave unrelated labs and drawing systems out of its initial path. Keep the iframe isolation.

**Could break.** Rooms that expect a video global at evaluation time, shared-object cleanup, closing while still loading and keyboard forwarding.

**Measure.** Record first and second openings separately. Mark iframe creation, video completion, script readiness, rack-data readiness, first panel layout and first responsive control. The successful ordinary rack path should execute no video initialization.

## 7. First search builds a book index on the page, then searches the library twice

**Potential saving — high on the first query, worthwhile on every query.**

`ui/finder.js:131–159,224–239,773–782`  
`ui/browse.js:325–335`  
`ui/surface.js:1118–1134`  
`ui/chapter.js:75–77`  
`ui/doc-search.js:10–15,31–57`

**Checked.** The input handler waits 70 ms after a change. Finder searches the catalogue, scores matches, sorts them, repeatedly filters them into shelves and builds result rows.

Manual results initially come from titles and headings. The full-text search loads the manual text and builds an inverted index synchronously in JavaScript. When the manual result arrives, `finder.paint()` runs the whole result drawing path again, including the catalogue search.

The stale-result guard prevents an old answer replacing a new answer. It doesn't eliminate all the work preparing the old answer.

**Counted.** `ui/docs/search.json` contains 3,952,238 bytes and 5,798 sections. Recounting with the tokenizer's rules gives about 779,125 token occurrences, including the weighted heading and title inputs, and 12,443 different terms.

For ordinary catalogue search, there are up to three substring searches per entry per query word, followed by sorting all hits. Only six results per group are normally shown. With five settled queries per second and manual completion, the catalogue can be searched ten times per second.

**Change.** Generate the manual index alongside the existing manual output, or build and query it entirely in a dedicated Worker. Return only the requested results. Update the manual group and total when they arrive, leaving the other groups intact.

Group catalogue hits in one pass instead of repeatedly filtering the same array.

**Could break.** Ranking, stemming, translated titles, offline search, keyboard selection and keeping the previous shelf first.

**Measure.** Compare first keystroke, first catalogue results and final manual results with a cold manual index and again with a warm one. Count index builds, catalogue searches and result-list replacements. Require one catalogue search per settled query and compare result ordering.

## 8. On a wide display the application starts reading things the person hasn't opened

**Potential saving — high during startup and early interaction.**

`ui/index.html:89–110`  
`ui/later.js:165–177`  
`ui/web-backend.js:345–379`  
`ui/os/app/ready.js:8–18`  
`ui/daw.js:779–798`  
`ui/surface.js:629–633,1368–1387,1402–1408`  
`ui/finder.js:431–441,749–756`  
`ui/browse.js:296–322`

**Checked.** There are several distinct costs between navigation and a usable desk.

The web backend establishes an initial engine song. The bridge obtains the song, the document loads, and `openPage()` establishes the restored or blank DAW song. A saved song is migrated by `ui/kept-song.js:24–27` and enters the document loading and migration path again.

Then the wide-screen default introduces more work. At 1,200 pixels and above, unless the stored preference says otherwise, `besides()` opens Finder. Its appearance starts library setup. The visible Finder also causes `everythingRead()` to get the shelves and manual contents, followed by further placement and Finder drawing. After 1.5 seconds `soundsToo()` starts preparing the drawers.

The home screen may still be covering this work.

**Counted.**

- The 19 preliminary script entries total about 1.67 MB of source.
- The filtered eager manifest contains 122 entries totalling about 2.92 MB, before transitive dependencies.
- The preset library contains 1,976 entries in 458 KB.
- The library index, scripts, scores index and manual index together contribute approximately another 775 KB of JSON.

These are inventories of the paths I checked, with possible overlap. They aren't a network waterfall.

**Change.** Keep Finder's root navigation available immediately. Let opening a shelf, invoking search or entering Map trigger the data each needs. Preserve explicit deep links and restored open shelves. Consolidate saved-song migration so the same restored document is normalized once.

I would extend `tests/browser/start-data.mjs:8–10` with the owner's wide window. Its current narrow-window case misses this default behaviour.

**Could break.** Offline readiness, restoration of the previous workspace, old-song migration and a first search issued immediately after launch.

**Measure.** Compare cold and restored launches at 3008 × 1692. Record time to usable transport, arrangement and first accepted edit, then main-thread activity for another five seconds. Separate work before first paint from work interrupting the first interaction.

## 9. The mixer and device editor manufacture controls that never reach the screen

**Potential saving — medium to high, especially on repeated repaints.**

`ui/daw-dock.js:38–42`  
`ui/surface.js:278–297,691–695`  
`ui/daw-mixer.js:34–65,80–86,119–149,158–185`  
`ui/daw-devices.js:20–50,133–151`  
`ui/daw.js:423–455`  
`ui/kit/plain.js:168–181`

**Checked.** The mixer calculates whether there is room to show sends and inserts before building the channel collection. Yet each track constructs its insert and send elements anyway. `strip()` subsequently discards them when the corresponding row is hidden.

The controls already contain DOM, accessibility attributes, formatting, event handlers and closures.

The device editor follows a similar pattern. It builds the sound cards and then selects a small subset for its compact instrument display. For recording tracks it calls `g.soundCards()` twice. The normal instrument route also repeats instrument discovery. A seek request can cause a subsequent animation-frame geometry check and scroll.

**Estimated cost.** The example song has three active shared effects and ten track inserts. Hiding both mixer rows can still manufacture 24 sends and ten insert ranges. The basic range alone contains at least six elements, so that is **at least 204 discarded elements**, excluding their wrappers, labels, menus and icons.

A four-layer instrument builds at least 24 layer controls before model-specific fields, envelope, playing and colour controls are considered. The compact card uses only a fraction of these.

**Change.** Move the decision before construction.

```js
ins: () => inserts(tr.inserts, at, name),
snd: () => sends(tr, ['tracks', t], name)
```

Then construct the visible entries at the point `strip()` needs them. For devices, choose compact or expanded sections before calling the control constructors, and use the first `soundCards()` result on the recording route.

**Could break.** The All button, `U.seek`, keyboard navigation, opening directly on an effect, pad strips and automatic expansion of a requested control.

**Measure.** Count ranges and knobs constructed versus connected to the document after opening a short mixer, a full-height mixer, a compact instrument and All. Hidden mixer rows should create zero ranges. Repeat while changing track selection.

## 10. Undo replays the entire fader journey, then saving copies the song again

**Done.** Where a gesture writes the same places again, the new values take the place of the last ones: 200 values are one operation
forward and one back. An operation that a listener has tied something to (`Doc.noted`) stays. Saving waits until no hand is on
anything and the page is idle, reads the parts that are new (in pieces of 4 ms), and does nothing when nothing changed. The backup
uses the same text. It still writes its list of eight songs whole. What follows is as it was found.


**Potential saving — medium on ordinary edits, high after long gestures and on large songs.**

`ui/kit/hold.js:28–34`  
`ui/os/doc/store.js:222–225,483–486,564,640–651`  
`ui/daw.js:754–763,791–795`  
`ui/daw-rows.js:495`  
`ui/kept-song.js:26–47,60–77`

**Checked.** A continuous gesture appears as one Undo step. Internally, merging concatenates the forward operations and prepends the inverse operations.

Undo calls `Doc.sync()`, checks the step, clones and applies the inverse operations to the live and shadow documents, notifies listeners and triggers the normal engine and page update. Every intermediate scalar value can therefore be replayed even though the screen only shows the beginning and end.

Then comes more work the person doesn't see. The delayed save after 600 ms obtains `X.plain()`, a deep JSON clone of the owned song, and `put()` serializes it again. The 30-second autosave also gets a clone, serializes for the ordinary save, then serializes again for the snapshot before checking its hash. Visibility and page-exit handlers can overlap these paths.

**Estimated cost.** A 120-change single-parameter drag copies 14,518 operation-array slots while merging. Undo then makes 240 operation applications across the two documents. The example song's periodic save processes roughly 1 MB of serialized text through its three stringify operations, plus parsing, hashing and storage, even when the snapshot proves unchanged.

**Change.** Compact consecutive numeric sets on the same existing scalar path into the original inverse and final forward value. Restrict this to plain local changes without intervening rules, recording or shared edits.

For saving, pass the owned document directly to the synchronous serializer. Produce one immutable string and use it for the ordinary save and snapshot. Skip unchanged periodic saves before serialization when the owned document has a dependable unchanged revision. Preserve forced backups.

**Could break.** Redo, cancel, interleaved recording, operation identities used by collaboration, preview ownership and crash recovery.

**Measure.** Make a long fader drag, inspect the resulting history step, then Undo and Redo. Compare complete documents and engine state. A simple drag should have one forward and one inverse operation. Observe serialization counts through a minute of untouched playback and one subsequent edit.

---

## How I would establish that Safari is actually faster

I would use one repeatable recording on the owner's display with the example song and one much larger project. Keep the same Safari zoom, backing scale and sound setting throughout.

| Gesture | What should disappear from the recording |
|---|---|
| Pinch for five seconds | Repeated header and cell construction |
| Scroll the song and Movement | Arrangement reconstruction on wheel input |
| Drag a note within one snapped cell | Repeated overlap calculations and grid drawing |
| Turn a fader during playback | Whole-document comparisons per value |
| Press Play and Stop | General editor reconstruction |
| Open a mixer or instrument | Construction of discarded controls |
| Open the same rack twice | Video startup and unrelated room initialization |
| Type the first search | Main-thread book indexing |
| Undo a long drag | Replay of intermediate scalar values |
| Change shells | Painting the outgoing view and duplicate initial draws |

For each, record Safari's JavaScript, layout, paint and compositing timeline through the last deferred draw. Report **the longest uninterrupted page task, the 95th percentile, the count exceeding 5 ms and the count reaching 20 ms**. Measure input-to-visible-response separately from total work. For the sound, record the existing gap and Worker starvation counters alongside the page trace.

One thing I would deliberately leave alone initially is the existing meter painting technique. `ui/daw-tracks.js:659–673` already avoids unchanged meter geometry and uses the clipping technique whose improvement is documented in `docs/SOUND-BUFFER.md:47`. There is still avoidable selector work in `follow()` at lines 677–682, but I would investigate that after eliminating the repeated construction of the meters themselves.

**The first implementation I would make is a persistent arrangement with a separate geometry update.** It is the one change most likely to improve zoom, scrolling, Play, editor changes and Undo together. It also removes the need for much of the focus recovery, scroll recovery and DOM lifetime management currently paid for by those gestures.

Everything above was read-only. I changed no files and ran no application or test suite.