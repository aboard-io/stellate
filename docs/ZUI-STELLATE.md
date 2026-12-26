# STELLATE on the zooming map's module

STELLATE's **Map** view uses the zooming map module in `ui/lib/atlas` (`ui/surface-atlas.js`, `ui/library-source.js`,
`ui/library-song.js`), replacing the older `surface-folders.js` map. The module gives headings that stay, previews by
kind, columns, search, a file strip, addresses, and a view for low vision. The Map view itself is built; and so is the
library beside the song (`ui/finder.js`), which has the module's columns with a preview under them.

## What becomes what

| Earlier or still in the page | With the module | State |
| --- | --- | --- |
| Map: the library's folders (`surface-folders.js`, removed) | A space, `ui/library-source.js`, shown by `ui/surface-atlas.js` | Done |
| Map: the manual under the library | The same space: each document read by the module's own reader | Done |
| The library beside the song (`ui/finder.js`): lists and a search box | The module's columns with a preview under them, from the same space | Done |
| Map: the song | `ui/library-song.js`, at the top of the space | Done |
| An editor that snaps to the window | Stays the page's own. The module says that a thing was opened, and the page opens it | Done |

## The space

    STELLATE
      This song       parts, sounds, notes (library-song.js)
      Songs           yours first, then the ones that come with it
      Sounds          by how they are made, modelled instruments first
      Effects         by what they do
      Genres          by family, then tradition, then year
      Films and pictures
      Scripts
      Studios and rooms
      Manual          by product, then document, then heading

A source is asked for one piece at a time and gives columns ([ZUI.md](ZUI.md)). `ui/library-source.js` makes its pieces from what the page
has already read (`S88Browse`, `songs/index.json`, `clips/index.json`, `photos/index.json`, `ui/docs/index.json`). It draws nothing, needs no server, and runs in
node, so its tests are node tests, and the plug-ins and the terminal have it too.

Names never change with the order: `lib/sounds/<id>`, `lib/songs/<id>`, `lib/manual/<doc>#<heading>`. An address kept today opens the
same thing next year.

## What a thing shows

By its kind, from `ui/lib/atlas/kinds` (docs/ZUI.md): a genre as its beat, tempo and chords; a sound as its instrument with the wave
it makes; a song as its parts in their colors; an effect as its curve; a film as a picture. A kind that STELLATE draws better than the
module (a rack, a modelled instrument) gives its picture through `source.picture`, drawn once by the page's own code and kept.

## What a press does

The module reports; the page acts, always by a command of the graph, so that a script can do the same.

- A sound: heard at once, and put on the chosen track by **Use**. A song: opened, after the one that is open is kept.
- A genre, an effect, a film, a script: what the library does with it today.
- A room or a studio: opened as now. The map is where it was when one comes back.

## Order of work

1. **Done:** `ui/library-source.js` and its node tests: every sound, song, genre, effect and document is in it once, and the order is the library's.
2. **Done:** The Map view (`ui/surface-atlas.js`), with the song at the top; the old `surface-folders.js` map is gone.
3. **Done:** The columns in the library beside the song (`ui/finder.js`), with the preview and **Use**. The preview is `ui/library-view.js`, the same one as on the Map.
4. **Done:** The library beside the song on a phone, by the keyboard alone and at twice the type size (`tests/browser/side-library.mjs`). Its first list is drawn from `ui/browse.js` before the module's files are loaded, so it is there as soon as the list it replaced: 15 to 20 ms after the press, on a desk. It has not been tried with people who use a screen reader.

Not done here: the song's own page stays as it is. It is where music is made, and it is not a map.

## Stellate's own adapter, roles, and audit

The standalone zooming map knows nothing of Stellate. Everything specific to this repository lives behind one plug (`tools/atlas/adapters/stellate.mjs` and `tools/atlas/adapters/traits.js`, plus `ui/library-kinds/stellate/` and `ui/library-song.js`), with the names of the library's parts in `ui/atlas-start.mjs` and `ui/atlas-parts.mjs`.

The map is a library with a repository of its own, Zoom Atlas, and that is the original. What is here is a fixed release of it: `ui/lib/atlas/RELEASE.json` has the version, the commit and a sum for each file. Nothing in it is changed here. A fault is mended there, with a test, and then the release is copied again:

```
node tools/atlas-vendor.mjs ../zoom-atlas    copies what is committed there
node tools/atlas-vendor.mjs --check          says which copied files are not as they came
```




- **Products and five roles:** `products/products.json` supplies the top-level products, with five fixed roles per product (`Interface`, `Engine`, `Tools`, `Tests`, `Docs`) laid out with Interface and Engine on top and Tools, Tests and Docs along the bottom.
- **Commands, globals, and SPL:** `ui/os/packages.json`, `ui/os/app/` command declarations (`C.def`, `C.defs`, `labCommands`), `S88*` global ownership, C++ include roots (`src/stellate88`, `src/vse88`, `src/host`), and `.spl` symbol scanning and syntax highlighting.
- **Component audit and palette:** [docs/ZUI-COMPONENTS.md](ZUI-COMPONENTS.md) audits Stellate's DAW, rack, library and surface views (`ui/surface.js`, `ui/daw*.js`, `ui/kit/*.js`) against `ui/kit/plain.css` and `tools/atlas/adapters/traits.js`, verified by `tests/atlas-on-stellate-traits.test.mjs`.
- **Three spaces inside Stellate:** the song (tracks, parts, devices along bars), the library (sounds, effects, genres, studios, the manual), and the system (products, folders, files, symbols, code and assets). See [docs/SURFACE.md](SURFACE.md) for the current page.

