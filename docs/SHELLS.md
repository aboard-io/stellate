# The studio's shells

A **place** is something you can open, such as the mixer or a track's note editor. Its **body** is the live editor. A **shell** lays out the bodies. Classic, Phone and Map share one tree of places, so changing layout can preserve the open editor, selection and undo history.

Stellate supplies the tree, kinds, bodies and shells to [Zoom Atlas](LIBRARY.md) as a plugin. Actions use the command graph in `ui/os`. See [The surface](SURFACE.md) for the view buttons in the top bar.

## The places

Use the place ID as a URL fragment. Track IDs start at zero, so `#t1.notes` opens the second track's notes.

| Place | Id | Its body |
| --- | --- | --- |
| The song | `song` | the arrangement: sections, tracks and patterns |
| A track | `t0` | none of its own; its parts are the four below |
| Notes, or drums, or a recording | `t0.notes` | the note editor of `ui/daw-notes.js` |
| Instrument | `t0.sound` | the instrument's panel, or the drum kit |
| Effects | `t0.effects` | the chain of the track. An effect opened there fills the place, and its arrow goes back to the chain |
| Movement | `t0.lines` | the lines and waves that move its controls, and what else does: how hard a key is played, a wheel |
| Whole song | `whole` | none of its own; its parts are the four below |
| Chords | `chords` | the chord row |
| Mix | `mix` | the strips and the master |
| Video | `video` | the scenes |
| Rooms | `room:KEY` | what `ui/rooms.js` mounts |
| Library | `library` | the finder |
| A shelf, a folder or a thing of the library | `world.sounds`, `lib/...` | places of the Map, read by `ui/surface-atlas.js`; their addresses are `#map/at/...` and, open, `#map/in/...` |

## Where each goes

| | Classic | Phone | Map |
| --- | --- | --- | --- |
| Song menu, play, position, tempo, key, undo, library, shell | the bar at the top, one row | the same bar, one row; the rest is in the menu | the same bar |
| Tabs Clip, Devices, Mixer | at the top of the part under the song | five tabs under the bar: Tracks, Clip, Devices, Mixer, Browser | not there |
| The song | the main part, always | the main part | a place on the map |
| Notes; instrument and effects | the part under the song: Clip, Devices | a screen: Clip, Devices | grown from its own place |
| Mixer | the same part, or the whole window | a screen | grown from its own place |
| Chords, console, video | the same part, with a cross; from the song's menu, the console from the mixer's | a screen | grown from its own place |
| A room | over the song and the part under it; the bar stays | a screen | grown from its own place |
| Library | the side, shown and hidden with B | a screen: Browser | its shelves are on the map, under the studios |
| Song menu, key menu, shell | a menu | a menu | a menu |
| A question | a dialog | a dialog | a dialog |

- The part under the song is there only while something is open in it.
- One editor is open there at a time. To open another replaces it, so nothing piles up.
- No shell has a window that floats over another. Everything is laid in the regions of the shell.
- A narrow window folds the side first, and then becomes Phone. When it is wide again, Classic comes back.
- A body is mounted once. A change of shell moves its box and does not make it again, so the caret, the scroll
  and the undo stay, and the sound goes on.

## How Arrange draws the song

`ui/daw-tracks.js` keeps each track's clips and notes in bars until the song or
that track's patterns change. `ui/daw-picture.js` turns the visible bars into
marks for the Map's drawer in `ui/lib/atlas/gl.js`. Zoom changes the time scale.
The row heights and type sizes stay in pixels.

One picture covers the chords, tracks and expanded drums. It sits inside the
scrolling lane with a margin on all sides. The browser moves it along with
the rows. Near an edge, Arrange draws the next stretch. The sticky ruler uses
the same drawer in plain canvas mode for numbers, parts and the loop. The lane
uses WebGL 2 with the drawer's plain canvas fallback. Covering or closing the
song releases both drawers.

Track heads and menus stay on the page. The buttons over the music keep their
names, keys and actions. During zoom their focus rings and hit areas stay
hidden until the picture has rested for 100 ms. A press, key, focus change
or request for a button's bounds places them immediately. Recordings, takes,
automation, feel, tempo, transitions and video still draw their own rows
at the current time scale.

## The plan

Use `ui/surface-plan.js` as the single source of Map positions.

**Arrange by signal flow.** Keep the position of each stage stable as its content, size and frequency of use change. Reserve packing and size-based sorting for other contexts. Musicians should find Effects in the same place in every song.

| Across, as the sound flows | Down, by kind |
| --- | --- |
| Clips, Sound, Effects, Mix, Buses, Master | the rows of the whole song (Parts, Chords, Transitions, Feel, Tempo, Video), then a straight row for each track, then Studios, Library and Manual |

- All clips are on one ruler of bars. The automation of a track is under its notes, on the same bars.
- A track is one row from its clips to its channel. The lines to Buses and Master are the sends and the outputs of the song.
- Zoom changes how much of a thing is shown, and not where it is. Its order: a shape, a name, its contents, its controls, itself.
- The names of the rows and of the stages stay at the edges when their things are partly out of sight.
- A name is written whole or by the one rule for short names (`S88MusicLabels.nameIn`), for all of a kind alike. An effect that
  has no room for its name has only its picture, and so have the others.
- What can be turned where it is stands in `ui/surface-near.js`: a channel's mute, solo, volume, pan and sends, two settings of
  an effect, the master's fader. One finger on a control is the control's; with a second one it is a pinch.
- The four parts of a track are tabs beside each other when one is open. A studio, a rack or a chapter has the window to itself, with
  its name and its cross: what is beside it is on the map (`ALONE` in `ui/surface-places.js`).
- Add track, Mix and Add bus sit above the signal chain. The mixer and individual channels, buses, master, sound, effects,
  automation and chords open over the arrangement. Transitions, Feel and Tempo share a panel with the Song controls and a bar ruler.
- The panel grows from its place without moving the camera. Press outside it, use the close button or press Escape to return.
  Pinching out of an editor gradually reveals the Map. A short pull springs back. Reduced motion skips the animation.
- On a phone the order is the same, across and down. The columns are narrower, and Studios, Library and Manual wrap.
- While the song plays the map draws the line of time, the clips that sound and the levels, and makes nothing again. A map that is
  not seen draws nothing.

## An address says where you are

`#PLACE@VIEW&song@VIEW`: the place, where in it, and where the song is behind it. `ui/surface-where.js` reads and writes the views.

| Address | What it shows |
| --- | --- |
| `#song@17-32,t3` | bars 17 to 32 of the song, from the fourth track |
| `#t1.notes@5-8,c3-c5` | bars 5 to 8 of those notes, from C3 to C5 |
| `#t1.notes@5-8,c3-c5&song@17-32` | the same, over that part of the song |
| `#lab:drone/in@...` | a room, and the view the room itself tells |

- A view is in bars, pitches and names, not in pixels, so it is the same view in a window of another size.
- A place that nobody has moved has no view in its address.
- The address is written when a movement has settled, in the place of the last one. Only going to another place adds a step to the
  browser's Back.
- A room tells its view with `S88Rooms.stand({ view, go, shows })`. There is no other way to do it.

## The shapes of a window

The shell's `narrow` rules decide when regions fold and Phone takes over. The page moves the existing editor on resize, so rotating a phone preserves playback. Height below 560 scaled pixels selects Phone even on a wide screen.

| Window, in points of the reader's type | Shell | Bar |
| --- | --- | --- |
| 1000 wide or more | Classic | one row |
| 821 to 999 wide | Classic, the side folded | one row |
| 640 to 820 wide, or less than 560 high | Phone | one row |
| less than 640 wide | Phone | two rows |

## The order of the work

When adding a place, check each layer in order.

1. Verify the pinned Zoom Atlas release with `node tools/atlas-vendor.mjs --check`.
2. Register the place and its editor in the plugin.
3. Try the editor in Classic, Phone and Map, including a resize while audio plays.
4. Open its address from a studio, the library or the manual as appropriate.
5. Check that the Map position follows signal flow and the finder and Map agree on the selected item.

Test 200% and 400% type. Pixel-based editors can reach their scaling limit on small screens. Verify that users can reach the focused control, dismiss the editor and return to the same address.

**Using AtlasKit in a separate app**

```include
source:atlas-music-layouts
```
