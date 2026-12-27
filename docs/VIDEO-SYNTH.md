# Video synth

Start with **Drum petals** on the Table. The snare bends the second oscillator. Select the console and choose **Open panel**. Press **Play**, then try **Pictures** and **Iris**. Raise **Return** and turn **Distance** slowly through the middle.

## Patch and play

Read each row from the left, then the row below. On a phone, read down. Each output at the foot of a module leads to the named inputs at the head of later modules. Press the source dot and then the destination ring. With no patch pending the two labels take you to the other end. **Picture** is the main input. **Key** selects the other side of the mixer and **Deflect** steers the beam.

**Across** and **Up** choose the two sliders played by the final picture. The app's hold gesture groups both changes for Undo. With transport recording or automation writing active during play, the normal automation recorder writes lanes such as `vid.synth.2.hue`. The desk samples them from the song before applying movement. Table gestures on the case dials still work. **Another** varies the current patch within the reaches in SPL. **Put in film** adds the live clip at the playhead. A monitor can also take the film or a clip directly.

**Light**, **Echo**, **Trace** and **Interference** each have ten pictures. **Two curtains** sweeps a wipe across two oscillators. **Stained steps** colours grey levels. **Wind tunnel** turns each return a little further. **Sound pleats** bends the raster with the mix. **Twin leads** puts the left channel across and the right channel up the tube. Stereo plots use 240 pairs averaged from the 1,920 samples per channel in each 48 kHz frame. The two sound thumbnails use calibration waves.

A [Table oscilloscope](SCOPE.md) can feed **In**, the monitor, a film or the Visual Lab as `scope:SLOT`.

## Signal and time

The integer part of song seconds times 25 selects a picture. One lazy WebGL2 context in `ui/video-synth/gpu.js` serves every synth and monitor, including the panel and the film path. It draws 512 × 288, or 384 × 216 below 600 CSS pixels. The JavaScript reference in `signal.js` serves Node, unsupported devices and context loss at the previous preview sizes. The monitor still has its own phosphor persistence. Film input takes the current scene before the transition and master, with synth layers removed on a desk to avoid recursion.

The source pass writes four textures. Each return rotates RGB about the grey axis, scales by 0.0078 times Return and adds the fresh feed. Scan draws short additive line segments with an inverse square root speed response. Out uses the same row timing and seeded damage as JavaScript and a 16-sample chroma filter. The shared player reads the requested rails for display and measurement.

On every request, walk back until the product of the return gains times √3 is below 1/255, or stop at zero gain or the start of the song. This takes at most **25 earlier frames**. Initialize with that earlier feed and replay the same transforms on every path. The estimate is for continuous RGB. Quantization can change a code, so the cache stores source feeds and always reconstructs the return.

Each rail is measured separately. The guard checks 8 × 6 block means of linear light and saturated red excess over the last 25 transitions. It counts reversals of at least 0.10 in a common direction over at least 12 blocks. The first six transitions pass. On excess it holds the most recent unrestricted frame within 25 pictures, then latches at one-second boundaries on sustained overload. This can inspect up to 49 earlier raw frames plus their own return histories. It never depends on the previously displayed frame. Downstream cuts and film processing can still flash.

## Commands

    tabletop.use preset="drum-petals"
    videosynth.preset slot=2 name="Iris"
    videosynth.set slot=2 key="TURN" value=54
    videosynth.patch slot=2 socket="Deflect" from="In"
    videosynth.move slot=2 key="LIFT" by="TRACK" track=-1 deep=45
    videosynth.source slot=3 key="clip" value="synth:2"
    videosynth.keep slot=2 name="Opening eye"
    film.put i=0 thing={kind:"CLIP",clip:"synth:2"}

Edit the two SPL files in `ui/video-synth` for the desk, labels, pictures, movement, variation and Tables. Run `node tools/video-synth.mjs` to remake the score, cases, Tables and contact sheet. Changes to case definitions also need `node tools/table-things.mjs`. Refresh the deferred script index with `node tools/later.mjs`.
