# STELLATE on the zooming map's module

The **Map** and the library beside the song share one catalog. Zoom Atlas (`ui/lib/atlas`) supplies headings, previews, columns, search, the file strip, addresses and a low-vision view. Stellate connects the catalog through `ui/surface-atlas.js`, `ui/library-source.js` and `ui/library-song.js`. The finder (`ui/finder.js`) shows the same columns with a preview beneath them.

## What becomes what

| Task | Source | View |
| --- | --- | --- |
| Browse folders | `ui/library-source.js` | `ui/surface-atlas.js` |
| Read the manual | Documents in the library space | Atlas document reader |
| Search beside the song | The shared library space | `ui/finder.js` and the preview below its columns |
| Browse the current song | `ui/library-song.js` | Top of the Map |
| Open an editor | Selection in Atlas | The page opens its own editor |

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

Atlas requests [one part of the source at a time](ZUI.md). `ui/library-source.js` assembles columns from `S88Browse`, `songs/index.json`, `clips/index.json`, `photos/index.json` and `ui/docs/index.json`. This data layer works without a renderer or server. Node tests, plugins and terminal tools can use it directly.

Use stable item IDs in links, such as `lib/sounds/<id>`, `lib/songs/<id>` and `lib/manual/<doc>#<heading>`. Reordering a list leaves those addresses intact.

## What a thing shows

By its kind, from `ui/lib/atlas/kinds` (docs/ZUI.md): a genre as its beat, tempo and chords; a sound as its instrument with the wave
it makes; a song as its parts in their colors; an effect as its curve; a film as a picture. A kind that STELLATE draws better than the
module (a rack, a modelled instrument) gives its picture through `source.picture`, drawn once by the page's own code and kept.

## What a press does

Atlas reports the selection. The page dispatches a graph command so a script can perform the same action.

- Select a sound to hear it. Choose **Use** to apply it to the selected track.
- Open a song to keep a copy of the current song before loading the new one.
- Genres, effects, films and scripts share their actions with the library.
- Open a room or studio, then return to the same position on the Map.

## Order of work

1. Check `ui/library-source.js` for one entry per sound, song, genre, effect and document in library order.
2. Check `ui/surface-atlas.js` for the song at the top of the Map.
3. Confirm that `ui/finder.js` uses the same preview as the Map through `ui/library-view.js`.
4. Exercise the side library on a phone, by keyboard and at double type size with `tests/browser/side-library.mjs`.

The finder draws its first list from `ui/browse.js` before loading the module. A desktop measurement recorded 15–20 ms from press to first list. This timing check tells us nothing about screen reader usability.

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

