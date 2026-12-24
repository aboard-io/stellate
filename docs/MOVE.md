# What went with the first Studio page

Until 24 December 2026 Stellate had two interfaces. The first one, the Studio page (`ui/studio.html`, drawn by `ui/spl-ui.js` and
the `ui-*.spl` libraries), was replaced by the page that opens now ([SURFACE.md](SURFACE.md), [DAW.md](DAW.md)) and deleted. Its
code is in git, before that day. This is the list of what it did and the new page does not.

Left out on purpose:

| What | Instead |
| --- | --- |
| Row views, side drawers, Overview | The map and the drawer |
| The Component Library page, and the scripts that drew the Studio | Nothing. They showed the Studio's own controls |
| Theme choices | One look |
| The voice's listening test | The lines it used are in `tools/vox2_train/refit/check.js` |

Not on the new page yet:

| Where | What |
| --- | --- |
| Effects | The measured picture of what an effect does to a test sound, with handles to drag ([PICTURES.md](PICTURES.md)) |
| Voices | The words a singer sings are set by the command `track.lyric` or a script. No field shows them |
| Pictures | A picture's script cannot be read or changed from the library |
| NEURON | The figure-of-eight orbits, **Make cube**, and zones that learn from a key or pass notes through |
| Composing | **Rewrite** and **grow** have no command |
| Score | A click on an empty staff adds no note |
| Transforms | Keeping a set of them under a name, and seeing them as a script |
| Sounds | Macros on a patch |
