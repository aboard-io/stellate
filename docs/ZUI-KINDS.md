# File kinds: structured previews

Known file types render as structured **Sheets** rather than raw source text. For example, `package.json` displays its scripts and dependencies, and a workflow YAML displays its triggers and jobs. Previews scale cleanly on the map, in filmstrips, and in column browsers, while opening a file renders a full page. **Source** always shows the raw file text.

Each kind reader is a lazy-loaded plugin grouped under a namespace so readers load only when a matching file is inspected. Host applications can place custom readers in their own folder and point their adapter's `kinds` option at it (`tools/atlas/adapters`).

    ui/lib/atlas/kinds/NAMESPACE/kinds.json     which files its kinds are for
    ui/lib/atlas/kinds/NAMESPACE/KIND.mjs       reads one kind
    ui/lib/atlas/kinds/NAMESPACE/OTHER.mjs      what its kinds share

## Which files

    { "id": "github-workflow", "name": "Workflow", "ends": ["yml", "yaml"], "path": "(^|/)\\.github/workflows/", "has": "jobs:", "whole": true }

| Field | Says |
|---|---|
| `id` | the kind's name in its namespace, and its module's: small letters, digits and hyphens |
| `name` | what people call it |
| `ends` | the end of the file's name, after a dot: `yml`, `tar.gz` |
| `names` | the whole name: `package.json`, `Dockerfile` |
| `path` | a pattern for the way to it, from the top of the project |
| `has` | words that are in its first 8 KB |
| `whole` | the sheet says all there is, so the map shows it and not the parts of the text |

Every one that is given must hold. Of the kinds that a file may be, the one that says most about its files is asked first: `names`, then `has`, `path`
and `ends`. When it gives null, the next is asked.

## What it gives

    export function read({ text, name, path }) { return sheet or null; }

It gets the text and gives a **sheet**, which is only data. It draws nothing, and does not know how large the box is. It does not run what it reads,
and asks nothing of the disk or of the net. Null says that the file is not of this kind after all, and so does a sheet with nothing in it.

    { name: 'CI', about: 'Run tests on every push',
      facts: [['Triggers', 'push, pull_request'], ['Config', 'package.json', 'package.json']],
      parts: [{ name: 'Jobs', bars: [['test', 0.6, '3 steps']] }] }

- `name` is the thing's own name, and not the file's when it has a better one. `about` is what it says of itself, in its words.
- `facts` are the few single values one looks for first: six or so. A third entry is the path of a file it names. It is a link when that file is there.
- `parts` are in the order they matter. Each has a `name` and one form:

| Form | Is | For |
|---|---|---|
| `facts` | `[name, value, path?]` | single values |
| `table` | `{ names, right, rows }`, all words; `right` tells which are numbers | like things with several values |
| `list` | words | names |
| `text` | prose | what is said in sentences |
| `tree` | `[how deep, name, note?]` | headings, what is in what |
| `bars` | `[name, 0 to 1, what it says]` | amounts that can be compared |
| `steps` | `{ group, rows: [name, [0 to 1]] }` | a pattern in time |
| `grid` | `[name, short words]` | chords, cells in order |
| `curve` | `{ points: [x, y], from, to }`, each 0 to 1 | an envelope, a response |
| `notes` | `[start, pitch, length]` | music |
| `colors` | `[name, '#rrggbb']` | a palette |

## What makes a good one

- Say what a person who knows the thing would look for first. A file's own order holds for what is a sequence; amounts go the largest first.
- Say numbers with their units, and names as people say them. No code, no braces, no `none`.
- Leave out what is empty. A part with nothing in it is not there.
- Never guess. What cannot be read is left out, or is given in the file's own words.
- A file can be broken, empty, or a megabyte long. A sheet of it is cut to 400 rows a part by the server.

`tests/atlas-kinds.test.mjs` holds every kind to this: each has a file in `tests/fixtures/kinds/NAMESPACE/KIND.*` or in the project, is set at five
sizes, and is given broken text. A kind that fails is passed over, the server says so, and the file is shown as its text.

`node tools/atlas/kinds-wanted.mjs FOLDER` says which files of any repository are still shown as text, the commonest first. That is where the next
kind is.
