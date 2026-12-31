# VideoLab

This is the implementation plan. Each section below has a test to pass before
the next section starts. The song owns the edit. A viewer owns no settings.


The player, shader table, renderer, modulation, drawing and controls live in
`ui/video-{player,passes,render,motion,art,panel}.js`. The example is Light Wheel.
The targets below describe the design. Verify graphics and timing on the device.

## A. Song and commands

Keep the scene editor. A linked film still follows sections and an independent
film still has its own strip. Expose that edit as the source `film` before
processing. Keep the new tracks outside that strip so replacing a film or
reordering sections cannot replace an insert or move a free clip.

Store `song.videoLab` only on first use. Absence plays the scene edit.
The object holds `shape` (wide, tall or square), `tracks` and a monotone
`next` ID. Tracks are in paint order, bottom first. They consume no sound
slots. Exclude the entire object from the engine snapshot in bridge.js.
Use the same document, SPL read/write and undo as sound. No second project.

- Track fields are id, name, mute, solo, opacity, blend, x, y, size, turn,
  clips, signals, stages and routes. Position is the center in fractions of
  the picture, size is a ratio, turn is degrees. Blend in premultiplied
  alpha. Mute wins over solo. A missing picture contributes transparent black.
- Clips have id, source, at, len, offset, rate, loop, fadeIn, fadeOut and warp.
  Use quarter-note beats, including fractions. The interval includes at and
  excludes at + len. Use a positive stretch ratio (source beats per beat).
  Map local time through ordered [timeline beat, source beat] anchors with
  linear interpolation. Slip adds a source offset. Loop wraps in source beats,
  zero plays once. A cut preserves both clocks, including partway through a
  warp. Copy and split give the new clip a fresh ID and its own routes.
  Fade lengths are in beats. After a cut, inElapsed and outElapsed measure
  the part of each ramp outside the clip. Take the lesser of the two gains.
  A new fade clears that side's elapsed time. Stretch scales both durations
  and elapsed times. Overlap two clips before issuing crossfade.
- Source strings use the existing clip vocabulary (clip:ID, photo:NAME,
  camera:SLOT, scope:SLOT, synth:SLOT), film, paint:ID and words. A slot
  is a Room address, never an index into the current camera list. Text and
  drawing settings travel with their clip or stage.
- Up to four signals. A signal has a source, mix or key mode, level, cutoff
  and softness. Start with self at unity. Also accept track:ID for another
  picture track's dry clips and feedback for the last output of this track.
  Resolve every dry track before any insert. No recursive cable reads.
- Up to eight stages, each with stable id, kind, on, wet and its controls.
  Keep slot order separate from identity. A stage can cross its result with
  an earlier stage's output by ID (zero uses its immediate input). Reject
  forward links. Disconnect references on deletion in the same undo step.
- Address a control as `vid.lab.T.stage.S.zoom`, `vid.lab.T.signal.I.level`,
  `vid.lab.T.clip.C.rate` or `vid.lab.T.opacity`. T, S and C are IDs.
  I is the socket. A route names the target, source, audio track and depth.
  Remap audio sources on track edits. Keep stored and moving values separate.

Use a single table of ranges, defaults and choices for schema, commands,
panels and pass compilation. Validate on import and edit. Use video.track,
video.clip, video.signal, video.stage, video.set and video.route in SPL.
One gesture produces one document transaction. Test a full script, invalid
links and ranges, moving a stage, deleting a source, undo and song round trip.

### An edit in SPL

On a fresh song, this assigns IDs 1, 2 and 3 to the layer, clip and stage.
In a longer script read `song.videoLab.next` before each insertion.
Socket and audio indices start at zero. A route with zero depth disconnects
the matching source. Forward stage links and out-of-range edits fail before
writing to the document.

```spl
video.track action="add" name="Room"
video.clip action="add" track=1 source="camera:3" at=4 length=12
video.stage action="add" track=1 kind="feedback"
video.set address="vid.lab.1.stage.3.zoom" value=1.15
video.signal track=1 socket=3 source="scope:2"
video.route track=1 target="vid.lab.1.stage.3.zoom" by="level" audio=0 depth=0.3
```

The source of truth for kinds and bounds is `ui/os/doc/video-lab.js`.
Use `S88VideoLab.control(track, address)` for the owner, key and range.
A numeric row gives low, high, default and integer flag. Choice rows start
with the default. An empty row accepts text. The clip clock and gain helpers
take local beats. Commands live in `ui/os/app/video-lab.js`. SPL spells
the internal argument `len` as `length`. The Node proof is
`tests/video-lab.test.mjs`.

### Removal order

1. Convert bundled song.video cues to timed clips in the SPL sources. Keep
   words, timing, referenced media and lyric tracks. Regenerate song data.
   Replace chip examples in lessons, presets, the manual and library indexes.
2. Separate paint frames, brush operations and 2D Motion paths from the
   channel bank. Retain brushes, shapes, fills, palette operations, photo
   import and animation. Remove solid meshes and the video 3D controls.
   Keep the Room's own geometry. Replace scene generators with synth feeds,
   2D paths and footage. Keep film transitions that work independently.
3. Remove the channel editor, cue commands, pixel designer and SPL pixel
   programs together with their consumers in Script, Blocks and the SDK.
   Retain ordinary SPL pictures. Move movie encoding to the common film
   renderer. Retire the separate karaoke chip render and channel modulation.
4. Remove os/video driver, pixel shader, chip bindings, native library,
   WebAssembly and their build targets, fixtures, tests and reference pages.
   Keep footage.js and mp4.js. Rebuild command, product, manual and lazy
   indexes with their generators. Check all bundled songs in Node.

## B. Track views and time

Keep the Add Track action in d7e6590fa and its shared Map menu. Opening
Video reveals the existing edit even at the sound track limit. Add a layer
explicitly inside that group. Use one track selection across Arrange,
Canvas, Map, Mix, Room and FX. Resolve by ID on every edit and undo.
Use the same beat grid and drag thresholds as audio. Draw clip edges, slip,
loop, fade and warp handles on the clip. Give each a keyboard operation.
Overlaps crossfade over the intersection. Test trim, split, slip, loop,
stretch, copy and fades at and between anchors and across tempo changes.

Request a camera through S88Footage.film('camera:3').shot(beat,w,h,playing).
Use absolute song time for live inputs and mapped time for recorded ones.
Keep camera exchange and seek replay inside S88RoomFilm. Do not change the
camera, monitor or their ownership of textures. Use the same path from
the Room's film cable and videotape. Test with a recording clip provider.

## C. Signals, stages and output

The FX tab uses the shared Lab board, ordered sockets, colored numbered
parts, icons, help and info sliders. Wrap on the grid, at least 44 px
to touch. Keep controls beside or below the work. No dropdown or overflow
page. The plot is the actual output. Draw only the selected handles in
display coordinates, mapping back through placement for edits.
Use locale keys for names, help and empty states.

| Kind | Controls besides bypass, wet and cross source |
| --- | --- |
| Feedback | center, turn, zoom, shift X/Y, decay, hue drift |
| Kaleidoscope | center, sectors, angle, mirror X/Y |
| Warp | center, wave, frequency, lens, twirl, flow, displacement, signal |
| Color | hue, curve, gradient ends, cycle, steps, solarize, invert threshold |
| Key | signal, cutoff, softness, invert, center, radius |
| Echo | trails, freeze, stutter period, slit width and direction |
| Analog | scan, tear, noise, tape, coarse pixel size (one is smooth) |
| Edge | amount, threshold, glow, radius |
| Tile | columns, rows, turn, mirror, shift X/Y |
| Words | text, lyric track, face, size, spacing, outline, path, unit, center |
| Paint | sheet, first frame, beats per frame, center, size |

Use one lazy WebGL2 context for the Lab. Reuse the synth and glitch shader
math, tape sampling and source providers. Compile a plan on document or
size change. Each enabled stage draws one full-screen triangle. Bind dry,
cross, auxiliary and prior frame textures as needed. Compute wet in the same
pass. Keep a texture until its last consumer. Alternate render targets,
never sample the write target. Allocate targets, history rings, uniforms
and command buffers at setup. Reuse them on every frame. Dispose on close,
rebuild on context restoration. Test plans and shader sources in Node.

Composite layers then apply the flash guard to the final output, including
cuts, overlays and bypass. Reuse the synth's linear-light and red block
tests and reversal window. A held frame must be a completed safe picture.
Use integer frame floor(song seconds × 25), tempo map and seeded noise only.
Replay from a known empty state or an exact checkpoint on seek, including
history and guard state. Cache repeated frame requests. A pause or reduced
motion holds the picture until an explicit edit or seek.

Live caps at 1280 × 720. Step down when late, skip display work before
starving audio and never wait on GPU readback in the audio path. Export
waits for inputs, starts with clean state and walks the same frame function
at 1920 × 1080. Swap axes for tall, use the shorter side for square. Share
the existing offline sample plan and encoder. Compare consecutive, repeated
and sought plans, including stutter boundaries and feedback resets.

## D. Motion

Read normalized song lanes before applying signed route depths. Clamp once
at the destination. Reuse the audio Lab LFO and envelope control and its
drag target. Sample clock, track level, bands, notes and envelope by song
frame. Export runs the same analyzers on offline blocks. Feed the evaluated
value to both uniforms and handles. Test remapping, recording, undo and
identical plans at a fixed frame.

## E. Paint and words

Store paths and strokes in normalized coordinates with palette and frame
references. Rasterize changed sheets at output size with smooth edges.
Fill uses the sheet's pixels. An empty sheet is transparent. Onion skin and
the live underlay belong to the editor only. Advance frames by clip beat.
Shape text once per layout with app faces and spacing. Walk arc length on
the path, advance by letter or word per beat and apply addressed letter
motion after layout. Test lyric rests, combining marks and frame boundaries.

## F. Library and delivery

Ship 24 named patches made with the same commands, a song with a camera
and a drawing, and manual examples that run. Test all plans twice, validate
shader sources with repository tooling and open every song. Run focused
Node tests, later, typecheck without writing its ledger, docs:check,
products and os_packages. Record results and unverified behavior in
build/VIDEOLAB-report.md.
