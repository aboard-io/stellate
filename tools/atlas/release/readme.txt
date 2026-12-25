# Zoom Atlas

A map of anything, that you zoom. Folders, code, documents, tables, sounds, pictures and events are boxes in boxes. Zoom out to see the shape of the whole. Zoom in and a thing opens where it stands: code as code, a table as a table, a document as a document. It works on a phone first, by keyboard, and with a screen reader.

## Start

You need Node 24 or later.

```sh
npm install
node tools/atlas/spaces/serve.mjs repo --root ~/some/folder
```

Open the address it prints. It answers this machine alone. It reads the folder and changes nothing in it.

## What is in it

- **Map, Outline, Columns.** Three views of the same things, at the same place. Outline and Columns are for people who would rather read than fly, and share all of the map's previews.
- **Previews by kind.** Each kind of file has a small reader in `ui/lib/atlas/kinds`: package files, tables, calendars, workflows and more. Adding one is one file. See [the guide](docs/ZUI-KINDS.md).
- **An address for every place.** The address in the bar brings you, or a friend, back to the same spot.
- **Notes and people.** Notes on any box, kept in SQLite. People who are looking at the same map see one another, and can talk.
- **What is happening now.** Programs and people changing files show on the map as they work.
- **Time.** A second page draws events on a line you zoom from centuries to days.

## The parts

| Folder | What |
| --- | --- |
| `ui/lib/atlas` | The module. The camera, the layout and the scene draw nothing themselves and run without a page. |
| `ui/atlas.html`, `ui/atlas-time.html` | The two pages. |
| `tools/atlas` | The server, the reader of folders, the links between files, and an export to plain files. |
| `docs` | Why it is as it is. Start with [the design](docs/ZUI.md), then [the arithmetic](docs/ZUI-MATH.md). |

## Tests

```sh
npm test
```

## Licence

MIT. The text viewers in `ui/vendor/tlo` have their own notices beside them.
