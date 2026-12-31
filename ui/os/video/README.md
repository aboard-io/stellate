# Footage

## Public API: `S88Mp4` and `S88Footage`

- `S88Mp4.read(blob)`: an MP4's pictures and their times, for a decoder. It reads the tables and not the film.
- `S88Footage.library()`: the clips of `ui/clips/index.json`. `card(ref)` is one of them, or one of the person's own.
- `S88Footage.film(ref)`: a film. `at(seconds)` is the nearest picture there is, at once; `exact(seconds)` waits for it.
- `add(blob, title)` keeps a person's film in this browser and gives its name, `own:` and what it holds. `mine()` lists them.
- `pack(song)` and `unpack(song)` put a song's own films in its file, and take them out.

## Files

- `mp4.js`
- `footage.js`


Uses: engine, host, music, core, app, doc, library.
