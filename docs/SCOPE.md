# Oscilloscope

The [manual](../ui/docs/scope.md) walks through measuring a note. Start on a blank track with **Bowed wave**, **Snare attack** or **Bars in stereo**. A track with a pattern keeps its notes. Each Table has a passive cord to input A and a monitor tuned to `scope:2`. **Reading a wave** is under Learn, Hearing.

## Commands

Numbers for tracks, buses, inputs on things and slots start at zero. A slot on the Table is called `scope`. An insert on a strip is called `slot`. The scope and a monitor on the same Table share the monitor's optical material and picture delivery.

```spl
room.use t=0 preset="bowed-wave"
scope.preset scope=2 name="Steady wave"
scope.source scope=2 key="A" thing=0 end=0
scope.source scope=2 key="B" t=1
scope.set scope=2 key="MODE" value=100
scope.source scope=2 key="B" auto=true
scope.arm scope=2 frame=50
scope.hold scope=2 frame=55 on=true
scope.hold scope=2 on=false
scope.set scope=2 key="SINGLE" value=0
videosynth.source slot=3 key="clip" value="scope:2"
visualLab.source kind="CLIP" of="scope:2"
film.put i=0 thing={kind:"CLIP",clip:"scope:2"}
```

Use `scope.open scope=2` for the saved instrument. Use `scope.live scope=2 on=true` for the direct live tube while playing by hand. This choice is local to the interface. One bench at a time can listen live. Turn it off to watch the song again. Film, monitor and synth inputs always request the song picture.

Use `scope.open t=1`, `scope.open bus=0`, `scope.open t=1 slot=0` or `scope.open bus=-1` for a temporary live scope. It accepts the same source addresses as a saved probe. Omit `scope` on the editing commands for this panel. Use `scope.close` to put it away. There is no change to the song from the temporary controls.

Choosing B explicitly compares the left of two sources. Automatic B gives left and right of A, or left before and after an insert. The effect preset looks for an occupied insert if A is not already one. With no insert, choose one after adding an effect. Set the knobs on a 0–100 scale. The steps and eight starting settings are in [thing.spl](../ui/table/things/scope/thing.spl). The controls are TIME, VOLTS, LEVEL, SLOPE, FROM, MODE, DECAY, SINGLE, CURSORS, FIRST and LAST. **Arm single** waits for the first crossing. The panel supplies the current picture number for arming and holding. A script can supply a nonnegative frame, defaulting to zero.

## Audio

The old wave tap folds the output to mono. The shared trace tap adds four rows to the existing watch and pack protocol, in order of output left, output right, input left and input right. The rows use the same clock and averaging window. The bridge provides them as `M.watch(place,'trace',callback)` with the newest `count` points at the right of each rolling row. It shares a tap between watchers at the same address and rate. The usual limit of eight simultaneous addresses applies.

The engine decimates by the nearest integer to the sample rate divided by 12,000. A Table output uses place kind 2, the Table track and four times the thing slot plus the output number. The audio graph ignores cords ending at the scope. Watching picks up the source after synthesis and before the cord. The scope applies the cord gain. Ordinary probes read the existing strip and insert capture points. The comparison preserves processing delays.

## Timing and light

The [video synth](VIDEO-SYNTH.md) listener measures distinct sources on demand with the export engine at 48 kHz. The Main strip can use the film export's own mix. Each 40 ms frame keeps 480 pairs, about 96 kB of sample data per second per measured pair. Measuring a second address costs another pass through the song. A song edit can invalidate the measurements. Nothing is stored in the song except settings, connections and frame numbers.

The common scope engine interpolates a signed level crossing. Auto scores crossings by their excursion on both sides over several distances within an 80 ms search window. This distinguishes the recurring edge of a complex waveform from small intervening ripples. With no crossing, Auto shows the latest sweep. Single finds the first crossing from the arming frame. Seeking backwards before it shows an untriggered screen. The full sweep after that edge can include later samples. Hold uses a fixed song frame. The live panel retains a sample window instead.

Full scale represents one volt peak. The graticule covers ten by eight divisions. The cursor pitch is the reciprocal of the measured interval and uses the song's tuning. A chord with changing relative phases still changes shape.

The beam deposits charge along each segment. Shorter travel concentrates the light. Short, medium and long phosphor combine one, four and twelve sweeps. A cold seek rebuilds them from sample addresses. The renderer limits the area of bright changes with the same linear-light grid as the video synth. At 48 cells, at most six may reach 0.10 mean luminance in a frame. Check any subsequent cuts and colour effects on the finished film.

## Focused checks

Use a rebuilt engine with trace kind 10. For a separate build in `build/mine`, run the JavaScript tests from the project root with `S88_ENGINE_DIR=build/mine`. The focused scripts are `tests/scope.test.mjs`, `tests/scope-engine.test.mjs`, `tests/taps.test.mjs --trace` and `tests/browser/scope.mjs`. The native target is `s88taps --trace`.
