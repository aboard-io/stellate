# What can go on the map

This is a source audit of the current page against [ZUI §5](ZUI.md#5-what-a-component-says-about-itself). Paths start in `ui/`. The last column grades today's implementation. The three columns before it specify the replacement. “Pass” on a helper means keep it in that role. It does not certify its parent, or claim a browser measurement.

**Fix in this order.**

1. **F1 — unintended work or lost work.** Browsing can replace a song, run a command, add a scene or edit the wrong target. Preserve drafts before dropping views. Separate entry from committing a change.
2. **F2 — trapped or displaced.** A panel hides the way back, a wheel or pinch goes to the wrong owner, or a window measurement puts an action out of reach. Fix the shared host before adapting individual editors.
3. **F3 — cannot tell what is here.** A generic block, description or stock picture hides the current state. Supply real data and a distinct mark before refining the art.

All F codes mean fail. Within a rank start with the shared path. Many failures have one cause. **C** means a card mounts controls on the plane (`surface.js:90` and `:92`). **D** means the drawer is built and scaled to fit (`surface.js:76–78`). **R** means the room gets an icon and words on approach (`surface.js:84`), **T** a library tile gets metadata or a shelf shot (`surface.js:85–86`, `:122`). Neither describes the editor's current state. Replace C, D, R and T with inert map operations from the same data as the editor. Keep all handlers inside the single lock. Evidence for the specific content appears in each row.

## How to read the inventory

[traits.js](../ui/lib/atlas/traits.js) exports the same dictionary as CommonJS and `S88AtlasTraits`. Read `traits[kind].lock` for a **kind**, then give the lock machine a lookup by **id**. Null means no independent editor. A child shown within another lock always uses its owner's lock. Sizes are design sizes in CSS pixels. The host gives the entire available rectangle at scale one. No minimum width is imposed.

| Locked column | Width × height | Scroll | Local zoom |
| --- | --- | --- | --- |
| Form | 640 × 520 | y | none |
| Page | 760 × 680 | y | none |
| Desk | 1080 × 640 | both | none |
| Time | 1080 × 560 | both | x |
| Grid | 960 × 600 | both | both |
| Text | 960 × 680 | both | none |
| Owner | No independent lock | inherited | inherited |
| Map | No lock | camera | camera |

Use the literal builder kind by default. Treat these objects as read-only. Several editors share the same dimensions. Refine a row by lane, a card by its stage, a drawer by tab, a place by room key and a tile by shelf and entry type. Use the same refinement for art and input. A kit effect badge inherits its owner. Only a standalone effect opens a Form. For example `t0.op1` is an operator, `t0.fx1` an effect, `mixing` a mixing desk, `room:export` an export form and a rack tile a rack. Keep the id across distances. These refinements are design data for the source adapter. They do not patch the builders.

## Existing guidance

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| Song, rows and drawer, docs/DAW.md:10–18 | Part stripes | Aligned notes | Time, Arrange | F2. A permanent drawer takes away song space. Open the selected editor alone. |
| Values and gestures, docs/HIG.md:189 | Value tick | True position | Owner, keyboard steps | F2. Wheel edits conflict with scrolling. Keep arrow and drag edits and give plain wheel to scroll. |
| Pictures and links, docs/HIG.md:253–267 | Family mark | Measured state | Owner, named controls and list | Pass. Preserve measured pictures and the equivalent list. |
| Sizes and keys, docs/HIG.md:232–234 and :274–280 | Mark only | Focus ring | Owner, normal size | Pass as locked guidance. Keep group navigation and 44 px touch targets. |
| Controls at intermediate distances, docs/SURFACE.md:29–38 | Stage mark | Readout | Form | F1. Controls appear while navigating. Retire those levels. |
| One press, docs/SURFACE.md:64–75 | Shelf mark | Preview | Page, explicit action | F1. Replace instant application with opening the item. |
| Snapping, docs/SURFACE.md:51–56 | Tool mark | Subject | Declared editor | F2. Local zoom is excluded. Delegate pinch by traits. |

## Surface, hands and library

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| Camera, dock and Find use window insets, surface.js:15–36 | Space mark | Work area | Owner, host | Pass for host measurement only. Publish insets once. |
| Handlers and editor entry, surface.js:300–308, :349 | Edge cue | Facing item | Owner, switch once | F2. Hardcoded eligible kinds, size and 700 ms guard. Use traits, visible cover and gesture lifetime. |
| Pinch exit, surface.js:322–326 | Parent bounds | Return point | Owner, release | F2. Exits during motion after an extra 80 px or wheel sum 110. Use the shared release machine. |
| Path, ruler, minimap, search and arrows, surface.js:203, :256, :265, :341, :395 | Location | Current bar and match | Owner, fixed header | F2. Multiple navigation surfaces compete for space. Replace minimap and drawer with Where and inline Find. |
| Dropped elements and selection, surface.js:111, :160, :333 | Corner | Selected id | Owner, restored focus | F1. Removing an element destroys uncommitted DOM state. Flush drafts to the host on input. |
| `track` frames a row, surface-land.js:30, surface.js:273 | Instrument stripe | Regions above devices | Map | F3. Skipped in small-item pass at surface.js:186. Draw a continuous named track. |
| `head` mounts track actions, surface.js:82, daw.js:117 | Speaker tab | Level, mute, solo | Form, track actions | F1. Scaled live head. Expose actions only after opening. |
| `row` and `rowhead` reuse row DOM, surface-map.js:39, surface.js:74 | Trace and flag | Values and units | Time and Form respectively | F1. Split drawing from editable rows and head menus. |
| `part` resizes and opens menu, surface.js:75, :96 | Repeat bracket | Span and repeat | Form, length and copy | F1. Replace live grip by end tick. |
| `plus` copies a part or opens add menu, surface-map.js:42, :80, :86 | Open cross | Proposed addition | Form, confirm target | F1. A navigation press can duplicate a part. Defer command. |
| `pick` shows groups of buttons, surface.js:83 | Forked cross | Families and target | Form, pick sound or insert | F1. Replace buttons by counts. |
| `region` paints patterns and opens notes, surface.js:190, :308 | Stepped notes | Pitches and velocities | Grid, roll | F2. Shared room pinch competes with note magnification. Give both axes to notes first. |
| `clip` is a recording button even on free tracks, surface-map.js:56–58, surface.js:80 | Cut wave | Peaks or MIDI events | Time, trim | F2. Free clip sends the user to Sound. Route by clip and media type. |
| `moves` grows a lane over the song, surface.js:45, :253 | Wave over dots | Aligned lanes | Time, edit points | F2. A second expansion state competes with lock. Keep its bar anchor in one lock. |
| `card` shows live settings, surface-map.js:64–83 | Dial arc | Stage values | Form, settings | F1 C. Replace generic coloured blocks at surface.js:194 with stage marks. |
| `drawer` fills a module grid, surface-land.js:16, :35–41 | Module stack | Active modules | Desk, selected tab | F2 D. Remove temporary tab switching and layout probes from preview. |
| `place` points to a room, surface-land.js:32, :39 | Door and tool | Selected subject | Desk by default | F3 R. Resolve the room key before choosing traits. |
| `folder` constructs groups and packs them, surface-folders.js:53, :66, surface-land.js:49 | Tabbed outline | Children and count | Map, fit | Pass for grouping and packing. Keep the tree separate from rendering. |
| Folder painter and opening, surface.js:127, :144 | Shelf outline | Pinned heading | Map | F3. Uses child size and phone thresholds. Use the shared area and cover thresholds. |
| `tile` opens a shelf entry, surface-land.js:54, surface.js:286–291 | Shelf tag | Facts and target | Page by default | F1 T. End direct use and automatic audition on entry. |
| `chapter` lays out manual columns, surface-land.js:63, surface.js:103, :280 | Folded page | Headings and text | Page, reading position | F2. Current fit can run sideways. Reflow to one readable column and remember section. |
| `preset` edits a copy, surface-near.js:13–18, :36–42 | Patch contour | Draft and target | Page, hear and apply | F1 C. Keep the copy outside the tile. Remove first-compatible fallback when the chosen track vanishes. |
| `genre` and `project` replace song, surface.js:288 | Rhythm fan and bound tracks | Pattern facts and arrangement | Page, Write or Open | F1. Show the saved song or genre before replacing anything. |
| `command` runs or asks, surface.js:289, surface-near.js:47 | Return hook | Effect and availability | Form, arguments and Run | F1. Never dispatch from a map hit. Preserve typed arguments by id. |
| `picture` adds a scene, surface.js:290 | Framed landscape | Still and scene | Page, Insert | F1. Separate viewing and inserting. |
| Saved item actions, surface-near.js:48–50 | Ownership dot | Changed flag | Owner, add and delete | F1. Confirmation lives on a button. Keep it inside the locked action and cancel on exit. |

## Song editors and devices

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| `song` Arrange sizes rows to screen, daw.js:136–139 | Stacked timelines | Tracks and loop | Time, arrange | F2. Compute row density from allocated box. |
| `transport` bar, tempo, key, undo and export, daw.js:59–84 | Triangle | Position and run state | Owner, play and undo | F2. Bar menus use global popup. Keep status on map and put settings in Files. |
| `files` opens, shares, saves and handles drops, daw-files.js:16, :79–82, :98, surface-land.js:20 | Binding rings | Save state, tempo and key | Form, name and files | F1. Live name field and drop overlay. Stage imports at named destination and keep rename draft. |
| Module grid, More and schema fields, daw-grid.js:33–39, daw-settings.js:14–27, daw.js:198 | Stack | Enabled groups | Owner, More | F2 D. Keep schema and column packing, build controls once in allocated space. |
| Sound browser, daw.js:363–371 | Shelf | Selected track and matches | Page, preview | F2. Aside duplicates library. Go to Sounds with target. |
| `chords` lane and progression, daw-rows.js:43, daw.js:303, surface-map.js:44 | Key stack | Runs, voicing and links | Time, progression | F1 D. Filling a drawer sets the part. Read by id until open. |
| `transitions` and `feel`, daw-rows.js:58–80 | Wedges and contours | Span, amount and curves | Time, edit boundary or rewrite | F1. Row menus and rewrite controls are live. Require locked edit. |
| `tempo` and automation, daw-rows.js:89–110 | Pendulum and trace | Ramp and points | Time, point editing | F1. Isolate curve input from pan. Preserve units and selection. |
| Waves and lanes, daw-moves.js:39, :63, :74 | Wave | Source and depth | Time, add wave | F2. Reads window twice. Use host bounds and keep the far trace. |
| Notes, drum hits, tools and velocity, daw-notes.js:18, :145, :181–199 | Note steps | Length and velocity | Grid, tools | F1. Editable canvases need exclusive input. Consume the opening contact before binding tools. |
| Note changes, transforms, repeated plays and SUB boxes, daw-writing.js:186–218 | Linked points | Selected ranges and links | Owner, Notes More | F1. Box drags conflict with map panning. Restore tool and selected range in roll. |
| Recording picture and trim module, daw-clips.js:12–41 | Wave | Real peaks and trim | Owner, clip | Pass for peak data. Cache by source and trim and mount edits in Time. |
| Free ruler, markers and clips, daw-freeform.js:133, :304–345 | Cut strip | Time base and marker ticks | Time, move and trim | F1. Clip drag writes timeline state. Gate it on lock and preserve snap. |
| `meter` mastering and extended sends, daw-freeform.js:153, :204, :229–241 | Segmented stem | Loudness, peak and routing | Owner, Mix | F3 D. Publish numeric values and routes to the map without mounting the meter loop. |
| `playing` and `pad` settings, surface-map.js:64–69, daw.js:252 | Offset ticks and hit square | Groove, pad tuning and shape | Form, play settings or pad | F1 C. Suppress hits on approach and isolate pad effects. |
| `sound` and `operator`, surface-map.js:71–74, daw.js:227 | Cone and cycle | Patch, layers and pitch | Page and Form | F3 C. The surrogate wave at surface-map.js:21 is synthetic. Show actual parameters until measured. |
| Voice settings, lyrics and language, daw-voice.js:13–39 | Voice mark | Tuning and syllable count | Owner, Sound | F1. Textarea draft can disappear. Keep draft and language with track. |
| `filter`, `shape`, `colour`, surface-map.js:75–77 | Slope, peak, clipped crest | Cutoff, envelope stages, drive and grit | Form each | F1 C. Use labelled settings for illustrative curves and remove live knobs. |
| `modulation` and drawn envelopes, daw-moving.js:28–32, :73 | Paired arrows | Destinations and range | Page, draw or type | F2. Popup sized in vh. Put the curve in flow. |
| `effect` and chain order, surface-map.js:105–108, daw.js:287, daw-mixing.js:91–103 | Family glyph | Response, order and bypass | Form, edit or remove | F1 C. Show order as data. Gate reorder and removal. |
| `plugin` status and picker, daw-plugins.js:42, :106, :122 | Plug pins | Device and status | Page, choose and adjust | F3 D. Expose missing and bypassed states without mounting a device. |
| `tone` and `strip`, surface-map.js:81–83, daw-parts.js:38–59 | Bands and rails | EQ, gate, compression and level | Form each | F1 C. Replace mute, solo and lamps with driven readouts. |
| `bus` and `master`, surface-map.js:88–96 | Return and funnel | Return, desk gain, EQ, compressor, glue, tape, limiter, out | Form and Page | F1 C. Remove Balance and Export from map. Use actual ceiling instead of example wave. |
| `mixing` desk, groups and sidechains, daw.js:330–345, daw-mixing.js:12–31 | Fader bank | Pan, group and routing lines | Desk, channels | F2 D. Keep bank scroll and selected channel outside drawer. |
| `perform` keys, pads, recording, speech and loop, daw.js:355, daw-playing.js:59–105 | Hand and keys | Held notes and take state | Desk, perform | F1 D. Arm only by explicit action. Release held input on cancel and keep take state in host. |
| `video` row, stage, layers, pictures, daw-rows.js:138–154, daw-video.js:47, :61, :107, :169 | Perforations | Scene spans and still | Time, scene and stage | F1 D. Use inert stills and keep scene selection across rebuilds. |

## Rooms

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| Room registry, lazy load and door buttons, rooms.js:11–35 | Door | Subject and availability | Owner, route | F2. Prefix routes bypass kind lookup. Resolve to the same id as the map before mounting. |
| Frame host, room-host.js:41–52 | Tool mark | Session summary | Owner, one frame | F2. Keys cross the frame but there is no shared gesture boundary. Route Escape after menus and pass start-edge state to host. |
| `compose` genre, draft and idea grid, room-compose.js:69–86, :140 | Sprouting bars | Draft form and idea | Page, compose | F3 R. Project draft before generating or playing. |
| `harmony` chord options and drag, room-harmony.js:20, :43–62 | Chord wheel | Active chord and neighbours | Desk, audition and edit | F2 R. Current chord index lives in mount. Keep it by progression. |
| `tuning` interval editor, room-tuning.js:20, :57 | Offset ladder | Scope and deviations | Page, edit scale | F1. Typed input is local. Persist pending steps before resize or exit. |
| `score` engraving and writing, room-score.js:48, :68, :94 | Staff | Measures and voices | Grid, read and edit | F3 R. Supply staff geometry without mounting writer. Keep observer cleanup. |
| `remix` launches parts, room-remix.js:8, daw.js:177–186 | Launch matrix | Queued and playing cells | Desk, launch and take | F2. Uses window dimensions. Size cells against container and retain launch state in engine. |
| `decks` waves and fader, room-decks.js:8, :64–67 | Two discs | Positions, tempos and blend | Desk, cue and crossfade | F3 R. Keep chosen decks and show cue positions even while stopped. |
| `export` ranges and job, room-export.js:18–25, :116 | Exit arrow | Format and progress | Form, render | F3 R. Job already outlives the room. Feed that job to the preview and reconnect on entry. |
| `face` instrument panel, room-face.js:17–21, :66 | Profile | Contact and microphones | Desk, play and move | F3 R. Retain element sizing. Use instrument geometry before mounting. |
| `neuron` voice, envelope and routing, room-neuron.js:22, :124, :169–170 | Four lobes | Active voices and routes | Desk, edit layers | F2. Lane, selected slot and picker live in the room. Save by track and close sheet before leaving. |
| `recording` clips and zoom, room-recording.js:26, :202 | Reel | Active take, clips and range | Time, cut and fit | F2. Wheel handler consumes Ctrl. Send local minimum at gesture start and restore time origin. |
| `io` devices and bus names, room-io.js:58–68 | Opposed sockets | Connected ports | Desk, route | F1. New input name is local. Save drafts separately from device refresh. |
| `script` editor, results and console, room-script.js:67, :101, :125 | Prompt | Draft lines and errors | Text, edit and run | F3 T. Use saved draft for preview. Keep console, caret and pending input with script. |
| `learn` courses, ear and theory, room-learn.js:64, :203, :263, :286 | Book | Exercise and progress | Page, practise | F3 T. Read progress into tile without starting practice. |
| `first` introductory drafts, room-first.js:61–63 | Empty steps | Current pattern | Page, finish draft | F3 T. Reuse saved per-genre work in Learn. |
| `notation` drills, room-notation.js:88–101 | Ledger note | Example and result | Page, answer | F3 T. Draw from saved round and never start a new round for preview. |
| `sight` practice and device settings, room-sight.js:55–59, :118 | Paired staves | Selected span and progress | Time, play passage | F2. Preferences survive but practice cursor is local. Store position and detach input on exit. |

## Shared parts

Rows starting with kit/ refer to the shared implementation even when multiple rooms use it. CSS, sprite sheets and sample data belong to the drawing or view that consumes them. They have no separate hit area.

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| Kit mounting, focus groups and status, kit/kit.js:29–46, :53, :120, kit/kit.css:1 | Owner mark | Owner summary | Owner, group keys | Pass as lock infrastructure. Keep roving focus and announcements. Call drop before removal. |
| `icon`, effect badge, synth and video glyphs, kit/kit.js:144–150, kit/icons.js:51–68, kit/iconsvg.js:7, kit/synth-icons.js:72–80, kit/video-icons.js:8 | Family silhouette | Same glyph with facts | Owner, named icon | Pass as mark sources. Reuse paths and vary same-family neighbours by data. |
| `button` and `choice`, kit/plain.js:10, :90, kit/labs.js:16–40, kit/plain.css:14 | Square and split pill | Pressed and current option | Owner, press and arrows | F1 C. Replace live buttons by state. Keep focus visible. |
| `field` and `menu`, kit/plain.js:95–102, daw.js:95 | Caret and strokes | Draft flag and value | Owner, type or choose | F2. Popup uses global bounds. Anchor inside lock and restore focus on Escape. |
| `knob`, `fader`, `slider`, `bar` and XY pad, kit/plain.js:34–55, kit/controls.js:40–61, :115 | Tick, rails, bar and point | Value, range and unit | Owner, drag and keys | F1 C. Pointer capture edits on contact. Render values alone and keep accessible slider keys inside. |
| `cube` and its rail, kit/cube.js:14–63, kit/controls.js:76–107 | Isometric box | Slices, path and point | Desk, XYZ | Pass for geometry. Draw from coordinates and bind the live follower only in lock. |
| Hardware wheels and caps, hw-controls.js:368, kit/parts.js:157–188, kit/parts.css:1 | Tick or slot | Setting and detent | Owner, drag and keys | F2. Wheel handler can take scroll. Restrict to explicit editing and use parts/ textures only inside. |
| Lab piano, `stepper` and `stage`, kit/labs.js:61, :71, :99–118, kit/labs.css:18 | Tooth, ticks and crosshair | Pitch, value and cursor | Owner, keys and canvas | F2. Stage uses viewport height and stores cursor locally. Give it a box and restore cursor. |
| Full video and `energy` graph, studio-components.js:50–57, :77–96, :414–432 | Frame and rising bars | Still and entry curves | Time, edit energy or video | F2. Both open dialogs. Route to the lock and retain pointer cancellation and keys. |
| Dialog and disclosure, studio-components.js:42–57, kit/dialogs.css:2, kit/editors.css:10 | Owner mark | Pending action | Owner, inline step | F2. Body dialogs and viewport limits obscure map. Put the step inside its lock. |
| Instrument window, kit/window.js:19–26, kit/window.css:2 | Face | Track and program | Desk, instrument | F2. Floating layer measures window. Remove frame controls and use the same face lock. |
| Local zoom binding, kit/zoom.js:28–31 | Owner mark | Extent | Owner, local scale | F2. Captures Ctrl-wheel before exit. Bind only in lock with shared edge arbitration. |
| `picker` search, groups and list, kit/picker.js:74–86, kit/picker.css:1 | Indexed list | Matches and choice | Page, choose | F2. Query and selection live on element. Persist by source, restore scroll and focus. |
| Shelf, taxonomy and thumbnail assets, kit/shelf.js:14–26, :54, :97, kit/shelf.css:1 | Folder glyph | Group counts | Map | Pass for placement. Use shelf/ pictures as identity art only. |
| Genre cards, kit/genre-picks.js:43, :79, :106, :118 | Rhythm fan | Pattern facts | Owner, hear | Pass for data. Separate preview from playback. |
| Effect plots, kit/fx-measure.js:242, kit/fx-pictures.js:19, :89, :227, kit/fx-pictures.css:1 | Effect icon | Measured curve | Owner, parameters | Pass for measured data. Use fx-start.json only on matching settings. Mark other plots pending. |
| Instrument drawing and microphones, kit/model-shapes.js:29, kit/model-pictures.js:40, :91–94, kit/model-pictures.css:1 | Profile | Playing point and pair | Owner, mic controls | F1. Document drag hooks could edit a preview. Use draw data alone until locked. |
| `patch` graph and list, kit/patch.js:44–51, :111, kit/patch.css:1 | Linked diamonds | Directed cables and joints | Grid, map and list | F2. Chosen part and view on element. Restore both externally. Keep container observation. |
| Unit network `net` and corner pad, kit/net.js:139–148, :177–184, kit/net.css:1, kit/net-sample.js:1 | Unit cluster | Active paths and corner | Grid, patch | F1. Local corner and pending connection disappear on drop. Save selection and commit completed edits. Keep sample data out of previews. |
| SUB links `sub-lines`, kit/sub-lines.js:37, :60–78, kit/sub-lines.css:1 | Linked notes | Conditional edges | Owner, Notes | F2. Global move listeners need cancellation on handoff. Keep keyboard endpoint selection. |
| `life` rule panel `sub-life` and cell board `sub-life-grid`, kit/life.js:51, :130–151, :194, :215, kit/life.css:24, :39 | Cell cluster | Actual generation | Grid, rule and cells | F1. Canvas captures presses. Show frozen generation until entry, store seed externally and replace viewport sizing. |
| Course boards for notes, drums, chords and form, kit/course.js:171, :219, :242, :251, kit/course.css:1 | Exercise mark | Attempt and verdict | Owner, Learn | F3 T. Expose board data without mounting exercise. |
| Video timeline `video-row`, `video-desk` and previews, kit/video.js:189, :250, :393, kit/video.css:71, kit/video-pictures.js:67, :100 | Film edge | Last matching frame | Owner, Video | F2. Window width directs scroll. Use container width and keep stills keyed to revision. |
| Timeline squares, kit/timeline.css:7–9 | Lane flag | Mute and modulation | Owner, row controls | F2. Fixed 24 px squares are too small for touch. Expand in locked row. |
| Source and file list, kit/source.css:11–18 | Prompt | Line bars | Owner, Script | Pass for layout. Keep container breakpoints. |
| Tutorial strip, kit/tutorial.css:2–6 | Step dots | Current task | Owner, Learn | F2. Fixed strip resizes application. Reserve space in owner only. |

## Studios, labs and lessons

Each row covers the renderer that a person enters. A different library script or factory patch using the same renderer inherits its row. The dispatch points are room-host.js:41, studio-runner.js:1075–1121 and studio-labs.js:864–902. The gallery and the instrument on a track are separate entrances. The catalogue test checks the studio and rack kinds in library-index.json. It does not run each script. The kit parts below inherit their owner's lock when embedded.

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| `studio` runner loads a script and wires a Back button, studio-runner.js:1086–1114 | Workbench | Study and current state | Desk, run or edit | F2 T. Remove second Back. Supply cached state without starting runner. |
| Track-hosted studio copies edits, track-studio.js:17–26 | Track plus bench | Hosted values | Desk, track instrument | F1. Timed copy must finish before dropping frame. Flush against the same track id. |
| Scripted panels for fifths, chords, voices, sound stage, form, notes, video and text, kit/sdk-panels.js:20–47, kit/sdk-panels.css:1 | Wheel, stacks or stage | Song-derived placements | Owner, play and follow | F1. Markup embeds buttons and old links. Project facts and route links through host. |
| Signal tools and study sketches, studio-runner.js:1113–1114, studio-control.js:5–12 | Curve and pencil | Parameters and track strokes | Desk, adjust study | F3 T. Use actual control strokes and values before starting runtime. |
| `loop` pattern and loss desks, loop-studio.js:118, :626, :756, kit/lesson-loop.css:2 | Broken ring | Active steps or pass count | Page, edit loop | F3 T. Render the stored draft and current pass. |
| Lesson progress, studio-runner.js:1118–1121, kit/lesson.css:6–9 | Dots | Step and result | Page, next exercise | F3 T. Publish progress on library entry. |
| Mix, chords and form, lesson-views.js:10, :33, :49 | Bank, stack, bracket | Focused channel, chord or span | Owner, lesson | F3 T. Preview lesson data separately from current song. |
| Counterpoint, ear, melody, band and cube, lesson-views-notes.js:107, :142, :161, :201, :295, kit/lesson-notes.css:38, :61 | Notes, ear or box | Answer range and last attempt | Owner, lesson | F2 T. Size picker and instrument from lesson bounds. Show last answer without starting next prompt. |
| DJ, tape and break, lesson-views-decks.js:33, :113, :261, kit/lesson-decks.css:20, :38, :56, :82 | Discs, reels or cuts | Beat, head or slice position | Owner, lesson | F2. Beat plot, machine, slices and roll use viewport height. Size from their boxes. |
| Rack lesson, lesson-views-rack.js:1–5, kit/lesson-rack.css:21 | Rail with target | Required connection | Owner, lesson | F2. Replace viewport height limit with allocated rail height. Preserve step. |
| Gallery and `lab` stage, studio-labs.js:261, kit/labs.js:48–99, kit/labs.css:18 | Flask | Group and experiment summary | Map for gallery, Desk for lab | F2 T. Gallery duplicates shelf navigation. Fit shelf and start stage only in lock. |
| Picture screen and controls, kit/lesson.css:59–61 | Frame | Scene and position | Owner, picture | F2. Screen and bar width use viewport height. Fit the allocated content box. |
| Drone patch ghost and machine frame, kit/labs.css:159, :240 | Wire and case | Current route | Owner, connect | F2. Fixed ghost spans window and frame reads vh. Draw and fit inside the lock. |
| Drone and touch plates, studio-labs.js:13, :16 | Four reeds and plate row | Held voices and active plates | Desk, voices or pressure | F3 T. Project held state and clear touches on exit. |
| Film, glitch and videotape, studio-labs.js:14–15, :20, :888 | Reels, torn edge and cassette | Strip, frozen block or frame | Desk, manipulate | F3 T. Publish last still and offsets. |
| Workshop and graphical sound, studio-labs.js:17, :19, :883 | Splice and pen trace | Cuts or drawn score | Desk, edit marks | F3 T. Read the working copy as paths. |
| Chord harp, studio-labs.js:18, kit/labs.css:76 | String fan | Held chord | Desk, sweep | F2 T. Replace viewport height with container height. Show voicing only. |
| `tape` table and mountain, studio-labs.js:21–22, :888–889, tape-studio.js:172–186 | Threaded reels and hill | Loop path or carrier positions | Desk, arrange tape | F3 T. Project paths from scene state without starting animation. |
| Chip studio, synth book and two sketch panels, studio-labs.js:23–26, :890–893, kit/sketch-paper.js:181, :346 | Chip, book and circuit outlines | Registers, page or patch | Desk, instrument | F3 T. Publish patch and page. Keep drawn lettering inside. |
| Visuals and solar, studio-labs.js:498, :596 | Frame and rings | Last image and orbital positions | Desk, steer | F3 T. Use current still and freeze motion on request. |
| Life experiment, studio-labs.js:896 | Cell cluster | Board and rule | Grid, seed | F3 T. Reuse the Life projection above. |
| Gravity and garden, studio-labs.js:649, :706 | Pendulum and sprout | Ball positions and planted notes | Desk, move and plant | F3 T. Keep last simulation state outside canvas. |
| Subway and bandstand, studio-labs.js:764, :807, kit/labs.css:88, :98 | Junction and stage | Current station and player positions | Desk, navigate or mix | F2 T. Size by container and show chord or track placements. |
| Tape and rack selector, studio-labs.js:850 | Reel over rails | Applied wear and rack | Desk, choose | F3 T. Reflect the selected track's chain. |

## Racks and classic panels

| Today and evidence | Far | Near | Locked | Result and change |
| --- | --- | --- | --- | --- |
| `rack` page, track, cabinet and script mounts, rack-studio.js:209, :586, :591–623 | Patched rails | Module order and routes | Grid, patch and play | F2. Scaled case DOM and competing zoom. Redraw local geometry and leave labels and hands at scale one. |
| Case rails, module drawer and drag, rack-case.js:41–55, :177 | Empty bays | Occupancy and fit | Owner, place module | F2. Body drag ghost escapes case. Clip to lock and expose move keys. |
| `matrix` lines and slots, rack-matrix.js:67–81, kit/parts.js:236 | Pin grid | Connected intersections | Grid, set routes | F2. Tip reads viewport and appends to body. Put endpoint names in the rail. |
| Cube and slots, rack-cube.js:24, :45, :68 | Box with ports | Active corner and slot graph | Owner, rack | F3 T. Draw the chosen corner and current path. |
| Module picker and keyboard jacks, kit/rack.js:37, :88–101, :119, kit/rack.css:22 | Socket cluster | Patch picture | Owner, list and arrows | F2. Appends picker to body. Use inline list and retain roving focus. |
| `module` faces, cap choice, panel packing, kit/rack-faces.js:42, kit/rack-dress.js:61–82, kit/rack-panel.js:64, :155 | Bolted plate | Ordered ports and settings | Owner, controls | Pass for geometry. Use packed picture, reserve decorated HTML for lock. |
| `jack`, `cable` and adapters, kit/parts.js:188, kit/rack-adapters.js:13, :48, rack-studio.js:415–429 | Socket and bow | Ends, direction and fan-out | Owner, patch by list or drag | Pass for cord geometry. Recompute from graph and start drag only inside. |
| `lamp` and signal reader, kit/rack-signals.js:19, kit/rack-lamps.js:53–71 | Halo | Driven signal | Owner, steady option | Pass as state source. Use latest reading and keep disconnect cleanup. |
| Panel lettering and readouts, kit/lettering.js:163, kit/parts.js:214 | Tick | Numeric setting | Owner, printed labels | Pass for outlines. Use map type for readings. |
| Numbered panels, sequencer and pressure plates, kit/hundred-panel.js:50, :58, :140, kit/hundred-panel.css:1 | Plate row | Active stage and pressure | Owner, touch plates | F3 T. Read stage and held plate without mounting controls. |
| `classic` programmer, `key` and wheels, kit/classic-panel.js:67–81, :115, :141–151, kit/parts.js:248, kit/classic-panel.css:1 | Keybed | Program and held keys | Desk, play and program | F3 T. Project parameter state instead of binding the live panel. |
| `step` drums, melodic line and pegs, kit/classic-drums.js:14, :66, kit/classic-line.js:16, :115, kit/classic-pegs.js:15, :78 | Tick, line and pin | Hits, ties, slides and peg heights | Owner, steps | Pass for pattern readers. Use data without listeners and key octave by track id. |
| Drum panels, kit/classics/boom.js:17, kit/classics/club.js:16 | Voice columns and time strip | Accent row and selected voice | Owner, drum steps | F3 T. Draw actual pattern and selected bank. |
| Bass line and peg keyboard, kit/classics/silverfish.js:16, kit/classics/walnut.js:34 | Slide and pegs | Pitch run and held lengths | Owner, edit steps | F3 T. Use line reader for both. |
| Patch case, kit/classics/fieldcase.js:46 | Twin cases | Slider values and sockets | Owner, patch | F3 T. Show actual normalled and patched connections. |
| Voice and orbit panels, kit/classics/quintet.js:25, kit/classics/orrery.js:58 | Five lamps and orbit | Active voices and modulation | Owner, program | F3 T. Use driven lights and static path on map. |

## System additions

The page builders above have no system renderer. These are proposed kinds with no current grade. `product` uses a package outline and a folder breakdown on the map. `file` goes from folded corner to symbol and line preview to Text. `symbol` goes from braces to a declaration and follows its file without an independent lock. `asset` goes from crop marks to still or duration to Grid. `component` goes from nested boxes to a state picture with its owning file to Desk. Show only content the source supplies. A link to a file grants no write capability.

## Reading at type 2, type 4 and 400% browser zoom

This is a check of the CSS in `ui/`. The type columns compare the room reserved today with the larger text and targets of [the design](ZUI-DESIGN.md#reading-without-a-small-print-exception). A fixed pixel font also needs wiring to the setting even when there is space. Browser zoom is a separate test. At 400% a 1280 × 800 window gives 320 × 200 CSS pixels before browser furniture. Width queries fire there. A fine pointer stays fine. A minimum height below 44 is a risk, a fixed height below 44 is a failure.

| Component and evidence | Type 2 | Type 4 | At 320 × 200 |
| --- | --- | --- | --- |
| Where, Find and layer, `atlas-page.css:7–22,35–36` | A result has 44 less 24 padding, only 20 for a 40 high line. Layer has 32. | An 80 high path line exceeds the entire 56 bar. | Phone rules hide ancestors and wide items. Results still clip and never wrap. Offer the full path and results in flow. |
| Code lock, `atlas-page.css:27–30` | 42 high lines at absolute 21 intervals overlap. | 84 high lines need four intervals. | Preformatted lines in a max-content column scroll across and down. Recompute the visible range and offer wrapped reading. |
| Map Close and hint, `lib/atlas/atlas.css:10–14` | The 30 high Close has a fixed line box. | A 56 px control font alone exceeds it. | Only a coarse pointer gets 44. The absolute button can cover the first line. Reserve a row. |
| Transport, ruler and track actions, `daw.css:7–14,24–28,39–45,148` | Section text at 26 has no leading in a 26 box. Mute is 24 × 22 or smaller. | An 80 high control line exceeds the 44 display and 64 bar. | The head still takes 124 before the time columns. Keep time scrolling local. Put named track actions in flow. |
| Knobs, choices and sliders, `kit/plain.css:15–34` | An 84 knob has room for just over three 26 px ems. Choice segments forbid wrapping. | A small knob is 64 wide for 48 px type. | The slider is 24 high. Break choice groups into rows and give each value a labelled field. |
| Tuning and voice routing, `room-tuning.css:12–16`, `room-neuron.css:10–11,19–22` | A voice number at 26 exceeds its 22 disk. The tuning input has 76 less padding. | The 44 high ruler type has an 18 high row. | Tuning stacks panels but reserves 256 across each row before the flexible bar. Phone actions guarantee only 42. Stack label and value too. |
| Decks and recording, `room-decks.css:7–16`, `room-recording.css:5,13` | A 32 px deck letter exceeds its 30 disk. Recording status clips at one line. | Five knobs still divide one bank. The names need rows. | Decks stack but each knob gets at most (320 − 16) / 5 px. The 300 high recording view alone exceeds the window. Keep transport reachable. |
| Script, `room-script.css:13,24–25,29–33` | Step buttons are fixed at 30 square. Suggestions hide overflow. | An 80 high control line needs a wrapping action row. | The sheet minimum is 260 high and the console is 260. Keep a single reading scroll and wrap long output. |
| Manual and library, `surface.css:105–111`, `kit/shelf.css:4–24` | The chapter index stays 210 wide. The shelf uses fixed minima until its container narrows. | The three shelf columns can remain side by side at 1280 despite the type change. | Both have single-column rules. The manual hides its index and tables can scroll sideways. Shelf rows guarantee 44 only on coarse pointers. |
| Learn and lesson progress, `room-learn.css:3`, `kit/lesson.css:8–9` | Round steps are 34 square and progress buttons 24 high. | The step number needs a growing box. | Steps scroll across. Provide a wrapping list of named steps. |
| Rack, picker and classics, `kit/rack.css:3–9`, `rack-case.css:4,29–33,70`, `kit/classic-panel.css:10–14` | Output labels forbid wrapping and the field stays 112 wide. | Absolute 24 square switches cannot absorb larger lettering. | The rail alone is 368 high. Group buttons guarantee only 34 on phones. Keep patch geometry and provide a list of controls and connections. |

A drawing, a frame supplied by another page and a row positioned by script need separate measurements. No grade for those follows from a flexible outer box.
