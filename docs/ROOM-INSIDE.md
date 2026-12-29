# Inside the Room: renderer decision

## The question

The Room uses the same WebGL2 context for the instruments, flight-case menu, radial action rings and Adjust plates. That lets an instrument hide a control behind it and lets the same lamps illuminate both.

This decision compared the existing renderer (`ui/tape-room.js`, `ui/tape-materials.js`, `ui/tape-batch.js` and `ui/table/stand.js`) with two ways to adopt [Three.js](https://threejs.org/) 0.187.0, an MIT-licensed development dependency. The estimates below describe that comparison. Use [Moving around a room](#moving-around-a-room) for navigation.

## The reckoning

| Factor | Own WebGL2 renderer | Three.js (second context) | Three.js (full port) |
| --- | --- | --- | --- |
| Added JS size | 0 KB (231 KB already loaded) | ~680 KB min (~170 KB gz) | ~680 KB min + port |
| Startup | 0 ms extra | Parse + 2nd GL init + shader compile | Parse + rewrite |
| iPhone 12 memory | 1 GL context (~25 MB) | 2 GL contexts (+30–50 MB VRAM) | 1 GL context |
| Lighting & shadows | Identical lamps, cubemap, 2048² PCF | Approximated; no shared shadow map | Re-implemented |
| 66 thing `look.js` | Shared directly (live Add shelves) | Unavailable in HUD context | All 66 rewritten |
| Sharp text | Canvas texture at seen px + aniso | Same (or MSDF atlas) | Same |
| First page impact | 0 bytes (loads with `room-parts.js`) | 0 bytes if lazy | 0 bytes if lazy |

## What would be lost

1. **One context, one depth buffer.** iOS Safari caps active WebGL
   contexts and charges tens of megabytes per context. A second Three.js
   canvas over `tape-room.js` cannot share depth, real studio reflections
   (`S88TapeMaterials.picture`), or the 2048² shadow map; tether lines
   and lifted rings would float over instruments without true occlusion.
2. **All 66 looks and procedural materials.** `ui/table/things/*/look.js`,
   `ui/tape-materials.js`, `ui/room/optics.js`, and `ui/room/synth-look.js`
   already draw real walnut, anodised aluminium, bakelite, felt, brass,
   and enamel in a handful of instanced `S88TapeBatch` draw calls. Using
   our renderer lets the Add flight case show the real 3D instruments
   spinning on its shelves for free. Porting all 66 looks, tape shaders,
   and optical passes to Three.js would take weeks and discard tested
   code for no visual gain.

## Decision

Keep the interface in the Room's WebGL2 renderer. The HUD design uses `ui/room/hud/` to supply meshes to `S88TapeBatch` through a `room.hud()` pass in `ui/tape-room.js`. This shares lamps, the cubemap and materials. The design targets below describe the intended performance and accessibility checks.

- **Text:** crisp 2D canvas textures rasterised in the app's own typeface
  (`Avenir Next` / system sans, tabular figures) at the projected screen
  pixel size (`devicePixelRatio`-scaled, mipmapped, 8× anisotropic via
  `room.picture`), re-drawn only when text changes or scale shifts >1.5×.
- **Backdrop:** when a plate or the flight case opens, a single cheap
  vignette/soften pass dims the room behind it; when closed, zero cost.
- **Rest & speed:** HUD springs wake the existing `stirs()` loop and
  sleep at 0 ms when still. Target budget: < 2 ms per frame on iPhone 12.
- **Accessibility:** `ui/room/hud/focus.js` mirrors every active 3D
  control as a real DOM tree (buttons, sliders, switches, radiogroups)
  with ≥ 44 px screen targets, keyboard navigation, and reduced motion.

## Moving around a room

Choose **Whole room** or press Home to frame the instruments. The marimba
requests this view on entry. Use the zoom buttons, wheel or pinch to zoom.
At a wall the lens widens so the camera can stay indoors.

Choose **Pan** to drag across playable surfaces without striking them.
Choose it again or press Escape to resume playing. Shift-drag or middle-drag
also pans. Right-drag or Alt-drag orbits.

Music rooms without a saved height use a 3.6 m visual ceiling. Two crossbars
run 32 cm below it. Tape installations retain the 2.4 m mounting grid so
existing hooks and pulleys still line up.
