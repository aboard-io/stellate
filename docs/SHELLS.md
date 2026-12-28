# The studio's shells

The program has one tree of places. Each place has one body. A shell says where the bodies stand.
Classic, Phone and Map are three shells over the same tree. The library that does this is Zoom Atlas
(`ui/lib/atlas`, a fixed release; see [LIBRARY.md](LIBRARY.md)). STELLATE gives it a plug-in: the tree, the kinds,
the bodies and the three shells. Each act of the plug-in is a command of the program's own graph (`ui/os`).

## The places

An id is an address: `#t1.notes` opens the notes of the second track.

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

## The plan

The Map is one surface, and everything on it has one place. `ui/surface-plan.js` works the places out, and nothing else may.

**The rule: the top level and the song are placed by the flow of sound, never by size.** A thing does not move because it, or
what stands beside it, has grown, has other contents or is used more often. No treemap, no packing and no sorting by size is
used for them. Whoever has learnt where Effects is finds it there in every song.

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

A shell's `narrow` says what gives way, and the library does it. No body is made again when the window changes, so a phone can be
turned while a room plays.

| Window, in points of the reader's type | Shell | Bar |
| --- | --- | --- |
| 1000 wide or more | Classic | one row |
| 821 to 999 wide | Classic, the side folded | one row |
| 640 to 820 wide, or less than 560 high | Phone | one row |
| less than 640 wide | Phone | two rows |

## The order of the work

Done, in this order:

1. The library vendored at a fixed release, with `tools/atlas-vendor.mjs` to check it.
2. The plug-in: the tree, the kinds with their bodies, the bar and the shells.
3. The song, the note editor and the drums, instrument, effects, movement, chords, mix, Remix and video in all three shells.
4. The rooms, the studios, the manual and the library as places in them.
5. What they replace, taken out: the plane of cards (its lock and its zoom), the drawer, and `daw.html`.
6. The map of the library joined the one map. Its shelves are folders there, and a thing opens in its place.
7. How the sound flows is the plan of the Map, and the first controls of a channel and an effect are in them there.

Left, in this order:

1. **The library's lists** (`ui/finder.js`, `ui/library-view.js`) become a view of the same tree, so that there is one list of what there is.
2. **Large type is laid out again.** At 200% and 400% an editor is now drawn larger, by at most as much as a window 320 points
   wide allows, which is 1.2 on a phone. That is not enough for low vision. Its parts should wrap and stack instead.
3. **The library beside the song has a splitter**, a small one, moved by hand and by keyboard.
4. **The menus of the bar** (song, key, tempo, export) become the library's menus.
5. **The rooms in a frame** (`ui/room.html`) lose their frame, one studio at a time.
6. **Two editors at once** on a wide window: the second beside the first, by a drag of its tab.
7. **The manual** tells of the places: each chapter says where a thing is in the list, the editor or the Library.
