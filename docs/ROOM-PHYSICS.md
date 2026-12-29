# The room as an instrument

Open **Trio in a room** and change one thing at a time.

1. Listen to the stereo pair alone. Turn an instrument, then move a microphone to hear how direction and distance affect the recording.
2. Switch the wall finish from felt to glass. Listen for the change in reflections after a note ends.
3. Hold the piano pedal down through a horn rest, then close the lid. Listen for the piano strings vibrating in response to the horn.
4. Add **PLATE** to the horn and listen on its near microphone. This effect belongs to the recording chain.

## Where reactivity belongs

Changing a lamp should leave a ringing piano string in motion. Derive the picture and the engine settings from the same song, then update only the parts of the simulation affected by the edit. Rebuilding the scene on every change would erase the performance.

1. Edit through commands, including gestures, scripts and undo. One tabletop host holds the placements, material choices, strings, microphones and room. Stand tracks refer to slots. Each owner's inserts stay on that track.
2. Normalize in [tabletop.js](../ui/os/core/tabletop.js). The native spec, drawing and controls are projections. The room rack reads inserts and dispatches the mixer's commands. It never instantiates an effect.
3. [Tabletop.cpp](../src/stellate88/Tabletop.cpp) provisions expensive resources outside rendering. At a block boundary, reconcile the new description with live slots. Keep compatible resonators, reset incompatible paths, smooth motion and gain. Never wait for a graphics frame.
4. Integrate contacts and source positions in 16-sample steps. Place note events on their samples. Each listening body reads earlier air pressure, then the sources publish together. Delay lines, filter memory and velocities belong to the simulation. Meters and poses flow back to drawing. Persist intentional automation only.

**Proposed improvement.** The projections currently use separate functions. Give each song revision an immutable description of every solid, radiator, pickup and material region in local coordinates. Index it by slot and generation so replacing one instrument with another of the same kind still creates a new identity. Derive the drawing and native data from those records and compare only the affected dependencies.

| Edit | Recompute | Preserve |
| --- | --- | --- |
| Move or turn a body | Solid transforms, projected source, receiver paths, lighting | Oscillator and string history |
| Change a hammer or bar | The affected part's contact or modal properties and appearance | Other parts and stands |
| Move a microphone | Direct and reflected paths to that receiver | Forces on every body |
| Change a wall or room size | Image sources, loss, diffuse delays and visible enclosure | Players and mixer settings |
| Add an insert | That owner's recording chain and rack view | Air, bodies and other channels |
| Move the camera or a lamp | View, shadows and reflected light | Audio |

## What is coupled today

- **Bodies.** Solids, impacts, and knocks through the support coexist with airborne coupling. Each model decides how pressure enters. The guitar samples near the soundboard, the snare at its head, winds near their outlets, the piano at three places through its lid. The former extra stand feed bypassed that lid. With it removed, the horn test at full pedal measured about −76 dB in the rest with the lid open and −85 dB shut, relative to digital full scale. These are engine levels, not measured sound pressure.
- **Emission.** The same local aperture and axis drive the high-frequency response toward other instruments, the pair, spill at neighbouring stands and each reflected path. The piano, snare, marimba and vibraphone now have explicit radiators alongside the existing guitar, cello, sax and trombone. Other models can radiate omnidirectionally. An aperture approximates a surface with a point and an angular response. The piano soundboard uses two coherent patches 76 cm apart for the direct pair. Each contributes half the source amplitude. The wall paths still use the centre. The ideal close pickup stays on axis at 30 cm.
- **Room.** [Band.h](../src/stellate88/table/Band.h) mirrors each source in four walls, the ceiling and the floor. Aim at the mirrored receiver for the outgoing angle. The delay budget covers the nominal 40 × 40 × 15 m room. [Scatter.h](../src/stellate88/table/Scatter.h) takes the early returns through four staggered, lossy paths around the mean travel distance 4V/S. The pair receives this tail. Instruments hear one another directly. They do not currently hear reflected pressure or mixer outputs.
- **Materials and light.** [materials.json](../ui/table/materials.json) defines material data and six room finishes. A finish links acoustic return and treble loss to independently specified colour and texture. Felt and glass are listening presets with estimated coefficients. Glass has a glossy appearance. Transmission, refraction through walls and measured absorption spectra remain open. Swappable parts include guitar strings, piano hammers, marimba bars, snare sticks and the trombone bell.
- **Recording.** The player rack receives its close signal and spill. The room rack receives the tabletop track. Dry to room changes what reaches those chains. A fully wet pair can hide an effect on a player. PLATE is the existing algorithmic insert. It has no location in the air.

## Steel and felt

Choose **The Table → Start from → Steel and felt**. The snare drives the suspended plate through a string, and a second string carries its stereo pickups to Way out. The chimes play through the air. Turn the screen, slide the damper and listen for which instrument changes. The cabinet starts on the room strip and uses whatever inserts that track already has.

- **Plate.** [Plate.h](../src/stellate88/table/Plate.h) models a 1.50 × 0.90 m sheet of 1 mm steel. Each of 160 modes combines bending stiffness and tension, with frequency-dependent loss. The higher modes are sampled sparsely. The edge condition is a simply supported approximation. Keys and physical blows excite local modes. The wired driver, two pressure samples and two pickup positions use the same mode shapes. At zero drive the wire is disconnected electrically. Air, blows and knocks can still move the sheet. With no outgoing string, the usual Table convention puts the mono sum in the air.
- **Screen.** Trace each segment in the baffle's local frame, including both legs of each early reflection. A 5 cm edge fade softens the transition. The absorption slider controls amplitude loss. It does not model diffraction or frequency-dependent transmission. A ray crossing below the 6 cm clearance still reaches the receiver.
- **Floor.** Floor reflection has its own gain and low-pass filter. The cloth setting affects both the floor return and transmission of knocks. Only the five upper surfaces excite the diffuse network. Knocks and loose-object impacts through the support remain separate.
- **Rack.** Select the cabinet and choose a mixer strip. The saved STRIP dial encodes zero for the pair and slot plus one for a player. Access is by instrument slot across track reordering. A replacement in that slot inherits the view. The cabinet shows up to eight faces. The panel exposes the insert chain. Moving or deleting the cabinet leaves the mix intact. The PLATE insert remains available independently of the suspended instrument.

## Remaining approximations

Small presets can produce different boundaries. The picture expands to fit the instrument footprints, while the acoustic calculation also includes sources and microphones. Extreme placements can exhaust delay storage.

**For future work**, derive one enclosure from all transformed solids. Measure decay and transmission before matching presets to construction materials. Test stability with every damper lifted before feeding reflected sound back into the instruments.

For an SDK estimate of how a finish affects decay, use RoomKit. Its rectangular model is useful for comparing presets before listening to the full simulation.

```include
source:room-rectangular-decay
```

## Focused checks

Run `node --test tests/table/{room,radiation,piano-air,hearing,made,plate}.test.mjs` with the rebuilt engine. The guitar test compares equal distances before reflections and checks irregular render blocks. The snare test checks the ceiling return against path length. Run the standalone impulse check at the top of [scatter.cpp](../tests/table/scatter.cpp) for return time, loss and reset. [room-racks.mjs](../tests/browser/room-racks.mjs) exercises real commands and checks the renderer's finish. [room-cabinet.mjs](../tests/browser/room-cabinet.mjs) checks the 3D cabinet and routing. Run it at 1280 and with `WIDTH=390`.
