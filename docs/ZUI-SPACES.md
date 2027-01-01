# Built-in spaces

Zoom Atlas renders any tree of items through a `Source`. Four built-in space servers run locally on loopback without committing downloaded datasets to the repository:

    node tools/atlas/spaces/serve.mjs repo --root <a clone>
    node tools/atlas/spaces/serve.mjs html5 [--cache <dir>] [--source <toc.html>]
    node tools/atlas/spaces/serve.mjs religions --zim <file.zim> --from <folder>
    node tools/atlas/spaces/serve.mjs time --zim <file.zim> --from <folder>

`--from` is where `tools/atlas/spaces/gather.mjs` wrote what it read from the ZIM file. It is made the first time it is wanted.
`--port` is 8098 when it is not given. Notes are kept in memory, unless `--data` says where.

## What a space gives

`indexTree` (`tools/atlas/spaces/tree.mjs`) takes a plain tree of things, each with an id, a name, a kind and a size, and gives all that
`tools/atlas/server.mjs` asks of an index. An id of `f:` and a path that ends in `.md` is opened as a page. What the space says of itself
(title, unit, credit, whether it can be turned) is `about` in `/atlas/manifest.json`.

## A repository

Without a repository layout adapter the first level is the top folders. The largest is opened into its own until none has more than a third
of the files, and there are never more than 24. The kinds are code, third party, settings and data, tests, and docs, told from the paths.

## HTML5 Living Standard

`node tools/atlas/spaces/serve.mjs html5` (`npm run start:html5`) maps the full WHATWG HTML Living Standard table of contents across six color-coded discipline groups (Foundation & DOM, Elements of HTML, Interaction & Microdata, Web Platform APIs, Syntax & Rendering, and Obsolete & Reference). Sections are fetched on demand from `html.spec.whatwg.org/multipage/`, cached locally under `.cache/html5` (ignored by git), and rendered as clean Markdown with WebIDL blocks, element summary tables, and internal cross-reference links. Cross-reference links connect elements in Chapter 4 to their Rendering rules (Chapter 15) and Obsolete notes (Chapter 16). Pass `--source <toc.html>` and `--cache <dir>` for offline use.

## Religions

What is under what is from one article, "List of religions and spiritual traditions", as it stands there. A name that has no article
is there all the same and says so. A name that is in the list twice has its place at the first, and the others lead to it. Beliefs, texts,
people, places and festivals are found by the first sentence of their articles: the word for what it is, and the first tradition that it names.
A size is the number of words in the article. The page "About this map" in the space says all of this to its reader.

## Time

`ui/atlas-time.html` has one axis, which is time, and it alone is zoomed. How long a year is on it goes by how long ago it was:
`s = -log(1 + (end of this year - t) / 300)`. A decade is as good as even, and over all of time every power of ten has as much room as the next, so
that people and writing are not a line at the end of a blank. It is one scale for everything, so a moment has one place. Events are named one by one where they fit. Where they do not, they are gathered by a step of the calendar: "312 events, 1789 to 1799", with
names from all through it, those most is written about first, and how many more there are.

Where one window has so much in it that its last year is three times as long as its first, no steps of one length fit, and they are uneven:
a billion years, a hundred million, and so on to AD 1 and 1500 (`ago`), or three in each of those (`ago3`). Those too low to say anything are
told with the next. They are always reckoned from all of them, so that moving joins no others.

- `ui/lib/atlas/when.js` has time as a number (years, 0 is 1 BC), the steps of the axis from 5 billion years to a minute, and dates in words.
- `ui/lib/atlas/time.js` has the view, what is drawn where, and the commands. It draws nothing.
- `tools/atlas/spaces/time.mjs` answers what is between two moments, by steps of one unit.

Of an article that tells by the date (a timeline, a year, a decade or a century, a history) `gather` reads every line of its lists and tables
(`tools/atlas/spaces/history.mjs`), and keeps the links of each. What a line leaves out of its date is taken from the headings it stands under, and
from the page: "July 20" under 1969, "44" under the first century BC. Nothing else is filled in. A line whose date cannot be completed, or does
not fit under its headings, is left out, and so are births and deaths, which the person's own article tells. A line of such a list or table is an event by its place, however short; out of prose it
has to be a sentence.

A date is kept as it was given. An event known only to its year is not put on the first of January: when days are shown it is in the foot of
the page, under "Some time in 1789". What went on from one year to another has the date it began. "Between 1914 and 1918" is all of that, "late
18th century" is its second half, and "40,000 years ago" is right to two places.

## The timeline as a table of history

- **The subjects stand side by side**, as in a printed one, under headings that are held at the top. There are only those that there were: Earth and life first, then science (tools), arts, settlements, and states and belief with writing. Where one comes to be, there is a new line of headings; over all of time, where there is no room for that, they are all at the top. A window too narrow for them has them under one another in each box, each with its name.
- **Text is wrapped**, and is put in as many lines as there is room for. What is known only to its day stays in sight as long as the day does.
- **Zooming in goes to what there is.** What is pointed at, or else what is near and has much in it, comes a little nearer to the hand with each step; from blank time one is led to the nearest event. Moving up and down is never touched.
- **What an event is about** is told from its own words, and from the first sentence of its article (`tools/atlas/spaces/subjects.mjs`). On 300 events that another reader sorted, the two agreed on 223.
