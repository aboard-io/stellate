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
| Effects | `t0.effects` | the chain of the track |
| Movement | `t0.moves` | the lines that move its controls |
| Whole song | `whole` | none of its own; its parts are the four below |
| Chords | `chords` | the chord row |
| Mix | `mix` | the strips and the master |
| Perform | `perform` | the performance controls |
| Video | `video` | the scenes |
| Rooms | `room:KEY` | what `ui/rooms.js` mounts |
| Library | `library` | the finder |
| Everything there is | `lib` | the map of the library |

## Where each goes

| | Classic | Phone | Map |
| --- | --- | --- | --- |
| Song menu, play, position, tempo, key, undo, library, shell | the bar at the top | the same bar, in rows | the same bar |
| List of places | the side, which folds and can be dragged | comes out over the page | not there: the map is the list |
| The song | the main part, always | the main part | a place on the map |
| Notes, instrument, effects, movement | the part under the song, with the four as tabs | a screen, with the four as tabs | grown from its own place |
| Chords, mix, perform, video | the same part, with the four as tabs | a screen | grown from its own place |
| A room | over the song and the part under it; the bar stays | a screen | grown from its own place |
| Library | a pane on half of the song | a screen | a screen |
| Song menu, key menu, shell | a menu | a menu | a menu |
| A question | a dialog | a dialog | a dialog |

- The part under the song is there only while something is open in it.
- One editor is open there at a time. To open another replaces it, so nothing piles up.
- No shell has a window that floats over another. Everything is laid in the regions of the shell.
- A narrow window folds the side first, and then becomes Phone. When it is wide again, Classic comes back.
- A body is mounted once. A change of shell moves its box and does not make it again, so the caret, the scroll
  and the undo stay, and the sound goes on.

