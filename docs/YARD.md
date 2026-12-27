# The Yard

A room in Studios, under Labs (`lab:motion`). It is one place with things that move in it and things that sound when they are reached: balls fall and
bounce, swings swing, planets go round, fireflies visit flowers. It took the place of three rooms: Gravity and Pendulum, Garden and Pocket, Solar System.

The name: a yard is where all of these are found together, and it is a word everybody has. "Motion" is taken: `motion.*` moves the pictures of a video.

| Thing | What it does | What sounds |
|---|---|---|
| Ball | Falls and bounces. It comes back where it began every so many beats, if asked | Its own note, or that of what it strikes |
| Swing | Hangs from a point. Its length sets how long it takes | At its lowest point. It strikes balls, flowers and stones in its way |
| Planet | Goes round in a number of beats, past marks spread evenly on its ring | At each mark. **Drops balls** lets one fall there |
| Firefly | Flies from flower to flower | The flower it comes to |
| Flower, stone, string | Stand still. A flower bends; a string is a slope to roll down | When they are struck, or a finger runs over them |

Twelve starts: eight give back the old rooms (balls, swings, the garden in four weathers, the harp, the rings), one lets balls fall on stones and strings, and three
mix them (a moon that drops balls, a swing in a garden, all of it). It opens with the four rings. The harp and the dawn have planets too: a low part that comes back, whose note changes every four bars.

## Its own time

- **Start** and **Stop** are the yard's. They never start, stop or move the song. The song may be still, or play.
- It goes at its own speed. **Follow the song** takes the song's tempo instead and begins on a bar. While the song is
  still there is nothing to follow, and it goes on by itself at that tempo.
- It sounds in a voice of its own, or through any track's instrument.
- **Write notes** puts what was just played in the song as an ordinary pattern: one step of Undo.
- **Play with the song** makes it the source of a track's notes, as the other sequencers do. It needs no room open for that,
  and what is exported has it too: sound, stems, MIDI, the score, film and projects.
- **Flams** (60 ms): two notes that are closer than this and not together sound like a mistake, so the second is soft and a third is left out.
  **At once** (8): one more note than this is left out.
- A note struck again within 180 ms is the ring of the one before, so a ball that rattles to rest is one note. A hop that short rises 4 cm, a
  seventh of the ball, and has under 1% of the energy of a fall from 5 m. A planet's marks and a finger's strokes are always played.
- Its own voice is as loud as a song: -14 to -23 dB RMS over the starts, peaks under -1 (`tests/yard-level.test.mjs`).
- When nothing moves any more it stops by itself. When a phone puts the sound to sleep it sleeps too, and goes on from there.
- Notes keep to the app's own Lock. Its button is the same one a track has. In its own voice a lock that lies
  between the keys sounds at its own pitch, and so do the notes that are written. Played live through a track it sounds the nearest key.

## By hand

While it is still, a hand sets where things begin: drag a ball, or throw it, and it sets out from there. While it plays, what flies is pulled and
thrown, and nothing of that is written in the song. What stands can be moved at any time. What is chosen has blue grips. A finger over the
bare ground sounds what it crosses. Two fingers, or the wheel, go closer.

Keys: arrows move the chosen thing (Shift, further), Enter goes to the next, Delete takes it away, Space starts and stops.

Any setting, of the world or of a thing, can have an LFO: four in all.

## Files

`ui/os/core/lab-yard.js` is the state in the song and its settings. `yard-world.js` is the world: Rapier, 120 steps to the beat, the same start
the same notes. `yard-player.js` is the clock and the sound. `ui/os/app/yard.js` has the commands (`yard.*`), `yard-stand.js` what stands on a track.
`ui/yard.js`, `yard-art.js` and `yard.css` are the page. Starts: `ui/spl/rooms/yard.spl`. Tests: `tests/commands/yard.js`, `tests/browser/yard.mjs`, `tests/yard-level.test.mjs`.
Pictures: [motion-lab](motion-lab).
