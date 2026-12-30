# Quickstart

Start with a phrase. Write it on a staff, play it into a loop, or give it words and choose a singer. Each part of Stellate works on the same song.

## Open Stellate

[Open the browser studio](https://stellate.app/daw/) and choose **Learn** or **Compose**. See [Setting up](../../ui/docs/setting-up.md) for sound, storage and offline use. The desktop app and plug-in also use this interface. The Node SDK lets you work with music in code.

For a local copy, use Node 24. Run `npm ci` in the repository root. Run `npm run dev` and open the local address it prints. To read the handbook separately, run `npm run docs:build`, then `npm run docs:serve`. Open [the local reader](http://127.0.0.1:4173/).

## Choose a starting point

[Make a first song](../../ui/docs/first-song.md) in about ten minutes, or choose a task below. Each product name opens its introduction.

| Product | Try it |
| --- | --- |
| [Composer](../../ui/docs/products.md#composer) | [Choose a style](../../ui/docs/genres.md) and change the chords. |
| [Studio](../../ui/docs/products.md#studio) | [Write on a staff](../../ui/docs/score.md), [loop a track in Looplab](../../ui/docs/looper.md#loop-a-track) or [build a rhythm with wheels](../../ui/docs/builder.md). |
| [Modeler](../../ui/docs/products.md#modeler) | [Change the attack of a piano](../../ui/docs/instrument-panels.md). |
| [Rack](../../ui/docs/products.md#rack) | [Connect modules](../../ui/docs/racks.md) to make a sound. |
| [Voice](../../ui/docs/products.md#voice) | [Compare six singers](../../ui/docs/singers.md) on one melody. |
| [SPL](../../ui/docs/products.md#spl) | [Write a musical phrase in code](../../ui/docs/spl.md). |
| [Play](../../ui/docs/products.md#play) | [Try a small instrument](../../ui/docs/studios.md) and bring the result into your song. |

To build a tool of your own, follow the example below. It turns a C major chord into D major.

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
- [Exchange songs with another application](../../ui/os/export/README.md) using DAWproject, `.als` or `.abl` files.
