# The room as an instrument

Try **Trio in a room**. Listen to the pair alone, turn an instrument, move a microphone, then switch between felt and glass. Leave the piano pedal down through a horn rest. Close the lid. Those are three different experiments in projection, reflection and sympathetic vibration. Add **PLATE** on the horn and listen on its near microphone. That last sound belongs to the recording chain.

## Where reactivity belongs

The song describes the experiment. The equivalent of React here is **a pure projection of the song and a reconciler that preserves physical history**. A piano string keeps moving when someone turns the lamp up. Rebuilding it on every edit would erase the performance.

1. Edit through commands, including gestures, scripts and undo. One tabletop host holds the placements, material choices, strings, microphones and room. Stand tracks refer to slots. Each owner's inserts stay on that track.
2. Normalize in [tabletop.js](../ui/os/core/tabletop.js). The native spec, drawing and controls are projections. The room rack reads inserts and dispatches the mixer's commands. It never instantiates an effect.
3. [Tabletop.cpp](../src/stellate88/Tabletop.cpp) provisions expensive resources outside rendering. At a block boundary, reconcile the new description with live slots. Keep compatible resonators, reset incompatible paths, smooth motion and gain. Never wait for a graphics frame.
4. Integrate contacts and source positions in 16-sample steps. Place note events on their samples. Each listening body reads earlier air pressure, then the sources publish together. Delay lines, filter memory and velocities belong to the simulation. Meters and poses flow back to drawing. Persist intentional automation only.

Today the projections are separate functions. The next useful abstraction is one immutable description per revision, keyed by slot and a generation for replacements, with local coordinates for each solid, radiator, pickup and material region. Derive the native and visual data from it. Diff those records by dependency. Slot and kind alone cannot distinguish a same-kind replacement within a single revision.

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
- **Emission.** The same local aperture and axis drive the high-frequency response toward other instruments, the pair, spill at neighbouring stands and each reflected path. The piano, snare, marimba and vibraphone now have explicit radiators alongside the existing guitar, cello, sax and trombone. Other models can radiate omnidirectionally. An aperture approximates a surface with a point and an angular response. The ideal close pickup stays on axis at 30 cm.
- **Room.** [Band.h](../src/stellate88/table/Band.h) mirrors each source in four walls and the ceiling. Aim at the mirrored receiver for the outgoing angle. The delay budget covers the nominal 40 × 40 × 15 m room. [Scatter.h](../src/stellate88/table/Scatter.h) takes the early returns through four staggered, lossy paths around the mean travel distance 4V/S. The pair receives this tail. Instruments hear one another directly. They do not currently hear reflected pressure or mixer outputs.
- **Materials and light.** [materials.json](../ui/table/materials.json) defines material data and six room finishes. A finish links acoustic return and treble loss to independently specified colour and texture. Felt and glass are listening presets with estimated coefficients. Glass has a glossy appearance. Transmission, refraction through walls and measured absorption spectra remain open. Swappable parts include guitar strings, piano hammers, marimba bars, snare sticks and the trombone bell.
- **Recording.** The player rack receives its close signal and spill. The room rack receives the tabletop track. Dry to room changes what reaches those chains. A fully wet pair can hide an effect on a player. PLATE is the existing algorithmic insert. It has no location in the air.

## Next physics work

1. Give both renderers the same transformed solid bounds. For undersized presets the picture expands around footprints while acoustics include sources and microphones. Extreme placements beyond the nominal envelope can exhaust delay storage. Add a floor path and test shielding with a movable baffle. The current support transmits knocks separately.
2. Start distributed radiation with two patches on a piano board. Distribute the source energy across them, compare front, back and near-field responses, then vary lid angle. Add reflected excitation to receivers only after measuring stability around a closed loop with every damper lifted.
3. Build a suspended metal plate as a playable body with driver, two pickups, edge supports and a movable damper. Share dimensions, material and contact positions with drawing. Test strike position, decay, pickup separation and a silent disconnected driver. Keep a rack's electrical return isolated from the air unless explicitly routed to a speaker.
4. Place rack faces in the scene using the same insert addresses as the current panels. A rack's physical position should only affect sound through a modelled emitter, contact or obstruction.

## Focused checks

Run `node --test tests/table/{room,radiation,piano-air,hearing,made}.test.mjs` with the rebuilt engine. The guitar test compares equal distances before reflections and checks irregular render blocks. The snare test checks the ceiling return against path length. Run the standalone impulse check at the top of [scatter.cpp](../tests/table/scatter.cpp) for return time, loss and reset. [room-racks.mjs](../tests/browser/room-racks.mjs) exercises real commands and checks the renderer's finish.
