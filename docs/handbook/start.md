# Quickstart

Build a musical tool with Stellate. Start with three notes, then take them into a studio, an audio engine or a view of your own.

## Import a kit

Open a terminal at the root of the Stellate checkout. Start Node 24 with `node` and paste this example. It runs without an audio device or a build step.

```js
const { nameToMidi, midiToName } = await import('stellate88/music-kit')

const chord = ['C4', 'E4', 'G4'].map(nameToMidi)
console.log(chord)                 // [60, 64, 67]
console.log(chord.map(midiToName)) // ['C4', 'E4', 'G4']
```

`stellate88/music-kit` resolves inside this checkout. For a web page served from the repository root, use `/kits/music-kit/index.mjs` in a module script. Keep the `ui/` and `library/` directories alongside `kits/`.

## Change the key

Move each pitch up two semitones. The notes now form a D major chord. Play with the interval and listen for the same shape in a different key when you play it on your instrument.

```js
console.log(chord.map(n => midiToName(n + 2))) // ['D4', 'F#4', 'A4']
```

## Read a signature

The reference below comes from the same source as your editor’s type hints.

```include
music-kit#miditoname
```

## Where next

- [Open a studio](#/studio) to turn a room and its instruments into an SPL script.
- [Follow a signal](#/signal) from an SPL filter to the native engine.
- [Find a kit](#/catalog) for your own tool or [search from a terminal](#/agents).
- [Explore the engineering chapters](contents.md) to follow a song from the editor to the speakers.
- [Exchange songs with another application](../../ui/os/export/README.md) using DAWproject, Live or Move.
