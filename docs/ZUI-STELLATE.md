# STELLATE on the zooming map's module

STELLATE's page has a map of its own (`ui/surface.js`, `ui/surface-folders.js`), older than the module in `ui/lib/atlas`. The module
is better at everything that is not the song: headings that stay, previews by kind, columns, search, a file strip, addresses, a view
for low vision. This is how the page comes to use it. Nothing here is built yet.

## What becomes what

| In the page now | With the module |
| --- | --- |
| Map: the library's folders, drawn by `surface-folders.js` | A space, `source-library.js`, shown by the module |
| Map: the manual under the library | The same space: each document read by the module's own reader |
| The library beside the song: lists and a search box | The module's columns with a preview under them, from the same space |
| Map: the song | `source-song.js`, which is there, at the top of the space |
| An editor that snaps to the window | Stays the page's own. The module says that a thing was opened, and the page opens it |

## The space

    STELLATE
      This song       parts, sounds, notes (source-song.js)
      Songs           yours first, then the ones that come with it
      Sounds          by how they are made, modelled instruments first
      Effects         by what they do
      Genres          by family, then tradition, then year
      Films and pictures
      Scripts
      Studios and rooms
      Manual          by product, then document, then heading

A source is asked for one piece at a time and gives columns (docs/ZUI.md). `source-library.js` makes its pieces from what the page
has already read (`S88Library`, `songs/index.json`, `genres.json`, `docs/index.json`). It draws nothing, needs no server, and runs in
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

1. `source-library.js` and its node tests: every sound, song, genre, effect and document is in it once, and the order is the library's.
2. The columns in the library beside the song, with the preview and **Use**.
3. The Map view, with the song at the top. `surface-folders.js` and the lists go away in the same change.
4. Phone, keyboard, screen reader and the budget for the first picture: no slower than the map it replaces.

Not done here: the song's own page stays as it is. It is where music is made, and it is not a map.

## Stellate's own adapter, roles, and audit

The standalone zooming map knows nothing of Stellate. Everything specific to this repository lives behind one plug (`tools/atlas/adapters/stellate.mjs` and `tools/atlas/adapters/traits.js`, plus `ui/lib/atlas/kinds/stellate/` and `ui/lib/atlas/source-song.js`), left out by `tools/atlas/release.mjs`:

- **Products and five roles:** `products/products.json` supplies the top-level products, with five fixed roles per product (`Interface`, `Engine`, `Tools`, `Tests`, `Docs`) laid out with Interface and Engine on top and Tools, Tests and Docs along the bottom.
- **Commands, globals, and SPL:** `ui/os/packages.json`, `ui/os/app/` command declarations (`C.def`, `C.defs`, `labCommands`), `S88*` global ownership, C++ include roots (`src/stellate88`, `src/vse88`, `src/host`), and `.spl` symbol scanning and syntax highlighting.
- **Component audit and palette:** [docs/ZUI-COMPONENTS.md](ZUI-COMPONENTS.md) audits Stellate's DAW, rack, library and surface views (`ui/surface.js`, `ui/daw*.js`, `ui/kit/*.js`) against `ui/kit/plain.css` and `tools/atlas/adapters/traits.js`, verified by `tests/atlas-on-stellate-traits.test.mjs`.
- **Three spaces inside Stellate:** the song (tracks, parts, devices along bars), the library (sounds, effects, genres, studios, the manual), and the system (products, folders, files, symbols, code and assets). See [docs/SURFACE.md](SURFACE.md) for the current page.

