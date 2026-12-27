# The zoomable interface

One idea, used everywhere: everything there is has a place on one surface. You move over it like a map. What you want to work on
locks to the window, at its normal size, and lets go when you pull away.

The same engine (`ui/lib/atlas/`) shows any hierarchical or timed space through a `Source`:

| Space | What is on it | Where it comes from |
| --- | --- | --- |
| A repository | Modules, folders, files, symbols, code, assets, and what is running | `tools/atlas/` |
| Structured trees | Encyclopedias, documents, tables, or any custom tree | `tools/atlas/spaces/` |
| Time | Events along a zoomable timeline from centuries to days | `ui/atlas-time.html` |

The math, with no web page in it, is in [ZUI-MATH.md](ZUI-MATH.md), and how much of it is seen, and in which state, in [ui/lib/atlas/density.js](../ui/lib/atlas/density.js). How it looks and behaves for a person is in [ZUI-DESIGN.md](ZUI-DESIGN.md).

## 1. Chunks, not everything

A space can be larger than memory. It is cut into chunks, as a map is cut into tiles, but along the tree and not on a grid: a
chunk is a thing and what is under it, up to 600 nodes, and where it is cut a node says there is more.

- A chunk is asked for when its node is **near** ([3](#3-three-distances)), and drawn when it is there. Until then its parent is drawn.
  Nothing is ever blank, and nothing waits.
- At most 6 requests at a time, nearest the middle of the window first. One that has left the window is cancelled.
- The least recently seen chunks are dropped over 400 chunks. The way back up from the view is always kept.
- Rectangles are relative to their chunk, so the numbers stay exact at any depth. The camera is in doubles.
- A place is for good. In a folder the large things come first, in a few classes, and in a class they go by name. Sizes are in steps, so an edit moves as little as it can.

## 2. Text is never a stretched picture

While the eye moves, words are drawn from their outlines at the size they have now. A picture of words that is scaled is a blur, so there is none:

- On the map, text is a distance field in WebGL, sharp at every scale.
- Elements of the page (`div`, `input`) are on the screen in two cases only: **locked**, at a scale of exactly 1 on whole pixels; or
  **at rest**, at the scale they were laid out for. While the eye moves, the map draws them.
- `will-change: transform` is never put on something with words in it that is being scaled.

Words under 7 px are not drawn. A bar stands for each line until then, and the words fade in over it from 7 to 9 px.

## 3. Three distances

| | On the screen | It shows |
| --- | --- | --- |
| Far | under 160 × 160 px, by its area | Its color, its mark, its name if the name fits at 11 px or more |
| Near | that and over, or 60% of the window | What is in it. Its name is a heading that stays at the top while any of it is in the window, two of them at most. What is further out is named in the bar |
| Locked | the window | All of it, to be worked |

A name is shown once: as a face when far, as a heading when near, never both. Names never lie over each other.

## 4. Lock and unlock

A thing worked by hand has a normal size: a table, a form, a document, a file being edited. It does not zoom. It **locks**.

| State | What it is | What ends it |
| --- | --- | --- |
| `free` | The eye goes anywhere | |
| `approach` | The thing the eye faces covers over 45% of the window. Its edge lights | Covering less than 40% |
| `locking` | It grows to the window, 220 ms | Arriving. A new gesture stops it where it is, and it is `free` |
| `locked` | Scale 1, whole pixels, elements of the page | Escape, Close, or a long pinch out |
| `pulling` | A pinch out in progress. The thing gives, up to 12% smaller, and says "Let go to leave" past the line | Letting go: before the line it springs back in 160 ms, past it, it leaves |
| `leaving` | It goes back to its place, 260 ms | Arriving. A new gesture takes over at once |

**What locks it.** A press on it, or Enter when it is chosen. Or zooming in: when it covers 80% of the window as the gesture ends, or 92% during it.
Cover is the larger of its share of the window's width and its share of the height, counting only what is in sight. A thing with under 30% of
either does not lock by coming near: a row right across the window is being read. It locks by a press.

**What unlocks it.** Escape, once (it closes a menu in it first). Close, always at the top left. A pinch out: one gesture whose scale goes
under 0.6, or 0.45 in something with a zoom of its own, where the pinch must also begin when that zoom is all the way out. Only the letting go leaves, so turning back stays. A wheel with Ctrl counts as one gesture until it rests for 180 ms.

**After unlocking** the eye is where the thing covers 62% of the window, or where you came from if you came by a press. It cannot lock again until the gesture that unlocked it has ended.

**Inside**, one finger or the wheel scrolls, and the edges do not leak: scrolling past the end does nothing to the map. A pinch is the thing's own zoom if it has one. Undo and find work as everywhere.

**One at a time.** Going from one locked thing to another flies across the map: out, over, and in, so you know where you went.

**The address** is written whenever the map comes to rest, so any view can be kept as a bookmark or sent to someone: `#at/<id>@x,y,wide` is a place over a thing (where the middle of the window is in it, in parts of its box, and how many pixels wide it is, as a map keeps its zoom, so that what was open is open on a window of any size), and `#in/<id>` is a thing that is open. It names what is there and not a point of the map, so it still leads there when files have changed, or on a window of another size. How the map is shown goes with it: turned about, one kind lit, colored by a layer, a search. Back undoes a lock.

Someone who asks for less motion gets every one of these at once, with no flight.

## 5. What a component says about itself

A component on the surface declares what it is at each distance (`ui/lib/atlas/index.d.ts`, `LockTraits`):

1. **Far**: a mark that differs from its neighbours without its words.
2. **Near**: a true picture of its state, drawn by the map. No controls to press by accident.
3. **Locked**: its size, which way it scrolls, whether it has a zoom of its own.

It must not: open a panel over the map, hold the wheel when it is not locked, measure the window to lay itself out, or keep state that is lost when it is dropped from the page.

## 6. The numbers it must keep

Tests measure these in a running page (`tests/browser/atlas*.mjs`). Nobody judges them from a screenshot.

| Measure | Limit |
| --- | --- |
| A frame while flying over the whole system, 95th percentile | 16.7 ms of work at 2560 × 1440 |
| The world point under the pointer, through a whole zoom | moves less than 0.5 px |
| Text: the scale it is drawn at over the scale it was made for | 1 exactly for elements; no bitmap text on the map |
| Two names on the screen that overlap | 0 |
| Frames with an empty hole where a parent was drawn | 0 |
| Nodes held after flying for a minute | level, not growing |
| Bytes for the first view | under 150 KB |
| From a press to working in the thing | under 300 ms |
| Lock, then unlock | back to the same view within 1 px |
| Lock flapping: zooming to and fro at the line | at most one change a gesture |

## 7. What it is built from

The idea is Perlin and Fox's Pad and Bederson's Pad++ and Piccolo. The way over is van Wijk and Nuij's. Seadragon and Deep Zoom gave
tiles by level, 3D Tiles the choice of tile by its error on the screen, Mapbox text from distance fields. Ordered treemaps are Shneiderman and Wattenberg's.

## 8. Everything is a command

The page's hands, the keys, a screen reader, a script, an agent and a fuzz test all do the same things by the same list, `ui/lib/atlas/commands.js`. It is Tiny Little
Office's way (a registry declared once, everything else drawn or checked from it) with a state that can be written down.

- **The model** (`model.js`) is all of the map but its drawing: where the eye is, what is chosen, the lock, the layer, the filter, whose links are shown, the size of type, who is
  followed. It has no page in it and takes the time as an argument, so a test runs an hour of use in a second.
- **A command** is `{ doc, keys?, input?, touch?, can?, does }`. `input` is a JSON Schema: a fuzz makes arguments from it, an agent reads it as a tool. `can(ctx, args)` says if it can be done now,
  or why not. `does` changes nothing itself: it looks at the map (`ctx.world`, `src/core/sight.js`) and gives what is to be, as data. The engine (`ui/lib/command-graph/engine.js`) keeps that, and the map goes there.
- **The map is a part of the engine**, `map`. Its state is what is chosen, the lock, and where the eye was sent last. What is shown and how is the library's, and undo gives it back; going about is not undone.
  The map says when it has come (`map:came`, `map:opens`, `map:arrived`, `map:lost`). In a proof these come at any time, and the map is one that nobody sees (`src/core/unseen.js`).
- **The graph**: a node is a kind of state (free, near, locked, finding, filtered, following…), an edge a command. It is walked, not drawn by hand, and tests hold that: every kind of state is reached
  by keys alone; from every one of them `home` leads back in at most three commands; no key means two things in one state; nothing is a trap.
- **What always holds**, after any commands in any order: numbers are finite; one thing at most is locked; the chosen thing exists or nothing is chosen; a filter never hides the thing that is locked or the way
  to it; `undo` of a filter, layer or link change gives back the same state; the same commands from the same state give the same state.

## 9. What is happening: agents, people and programs

One kind of news, from anything that works on the system: `Doing { who, kind: 'agent' | 'person' | 'program', id, what, verb, at, until?, from?, to?, branch? }`. `verb` is one of read, edit, test, run, wait, done, failed.

- **On the map** a thing being edited has its worker's colored corner, a flag with a name as far out as names are drawn, and a line across its face for the lines being changed. Farther out, what holds
  it carries a count. It fades over two minutes from "edit" to "changed today", which is a layer. Nothing flashes, nothing moves.
- **News** is a list, newest first, one line each, joined when the same worker does the same to the same thing. Choosing one goes there. It is never put over the map without being asked for: a count in the bar.
- **Where it comes from**, best first: a worker says so (`tools/atlas/say.mjs`, or a hook of its tool); its worktree shows it (a file changed in a git worktree of this repository is that branch's worker's); the file changed.
- **Running** marks the file a program started from, with a clock, the word “running” and the elapsed time.
  A closed folder carries the count. The outline and the People panel say it in words. Under More, **Being worked on**
  includes running files and **Running** shows just those files. Quiet hides the marks. There is no control over the program.
- **What counts.** While a page is connected, the server looks at its user's processes at most once every three seconds,
  less often on a slow machine. It skips anything under three seconds. A run between looks can pass unseen. An entry
  file must resolve to an indexed file in this checkout or another worktree of the same repository. A relative name needs
  the process's folder. Linux gives it in `/proc` and macOS is asked once with `lsof`. If the folder is unknown, leave it out.
- **What is kept.** A program's `Doing` has the file id, short program name in `who`, branch and start time in `at`.
  While it runs (`verb: 'run'`) it stays in memory, with no two-minute fade. When it disappears, one `done` item
  goes into news, for example “stopped after 4 min”. Times are estimates from the process list. Only those who can
  read news can see it. No command, arguments, environment, process id or folder go into news or the log.
- **People** are the same, with a view: their pointer's place as a point in a thing (id and 0..1 across it, never pixels), what they have locked, and a flag when out of sight at the edge nearest them.
  Following someone moves the eye with theirs until any hand of your own.
- **Notes** hang on a thing by its id, or on words in it by their quote (Tiny Little Office v2's `Comment` rows, threads, "@", and its `Review` rows to accept or reject a change). A note whose thing is gone goes to what held it, and says so.
- **What may be changed** by whom is said by the platform (`can(who, verb, id)`), asked by the server at every write. The page only draws the answer. The default: this machine's own user may do everything, a guest reads and notes.

## 10. Connections that are not the tree

Imports, calls, includes, a test to what it tests. There are thousands, and all of them at once say nothing. So:

1. **Nothing is drawn until asked for**, but each thing may say how many: "used by 14, uses 6".
2. **One thing's**, when it is chosen and links are on: what it uses and what uses it, rolled up to what is now drawn. A link into a folder that is closed ends at the folder, with its count as its width. At most 12 each way, the
   heaviest, and "and 9 more". In is one color with one dash, out another. They follow the borders between things, gathered where they go the same way, never across a name.
3. **Between modules**, when the space is far: only links between the top modules now in sight, at most 2 a module, those above the usual (more than their sizes would lead one to expect), and always every link that goes against the layers (a cycle).
4. **All of them** is a table, not a drawing: modules by modules, in an order that puts cycles in blocks on the diagonal. It is a classic view: it locks.

## 11. Calm: seeing less

- **A scope** is a rule kept by name: within these things, these kinds, this layer above that number, these words, being worked on now, with notes, changed since a day.
- **Three ways to apply it.** *Lit*: all is there, what is not in it is pale. *Sparse*: what is not in it is not there and is not asked for, only its ground, and what holds it says how many. *Only*: the results alone, laid out anew, each with its path.
  Lit and sparse never move a thing. Only is another place, and says so: a flight there and a flight back to where the eye was.
- The scope is in the address, and in the bar with its count and a way out of it. Searching is a scope that has not been kept.
- **Quiet** turns off all news, flags and other people at once, until it is turned off. What was missed is counted.

## 12. For eyes that do not see well, or at all

Not a mode beside the map. The map has these always, and a test holds each.

- **Type** is a setting of the person, 1 to 4 times, and is not the zoom: names, bars and editors grow, and a thing opens when its larger heading can be read. At 4 times on a window 1280 wide all still works, with no scrolling two ways.
- **Contrast**: three grounds (paper, white, black) at 7 to 1 for words, 3 to 1 for edges; color is never the only sign.
- **One at a time**: the thing chosen, alone, as large as the window will hold, with where it is, what is in it, what is beside it, and the news and notes on it, all as text. The arrows walk the same map. It is the map with one thing on it, not another page.
- **As a tree**: the same things as a real tree in the page (roles, levels, "3 of 12"), always there for a screen reader and shown when wanted. It holds what is held, no more, and grows as it is walked.
- **Said**: every command says what it did in one sentence ("Core, 412 files, 3 being worked on"), once, and never while moving.
- **The eye follows** the chosen thing, and a magnifier (the system's own) finds a real focus to follow. All targets are 44 or more. All of it works at 400% browser zoom and with colors forced.

## 13. The phone first

Most people's only computer is a phone. The map is designed at 390 by 844, held in one hand, on a slow network, and then given more room; never the other way about.

- **Everything by thumb.** Every command that is not only a report of a gesture has a way to it by touch (`touch` in its entry), and a test holds that. Nothing needs hover, a right click, two hands or a key. A pinch always has a one-finger twin:
  tap to go in, the bar's Up to go out, + and − by the thumb to zoom.
- **The bar is at the top**, on a phone too, because what is at the bottom is missed. Two rows: where you are (Up, the name, File, Turn, List, Find), and how the map looks (the kinds, and with room the layers and the zoom). In something open the second row is what is known of it.
- **One finger on the map pans, two zoom.** In a locked view one finger is the view's own (it scrolls, it draws), and two fingers pinched well in leave it. A pinch never makes, moves or presses anything.
- **The strips are laid for the window.** A tall window gets tall chunks: a Source may be asked for a shape (`aspect`), so a phone is not shown a desktop's map made small.
- **The network and the battery count.** First picture within 100 KB over the wire; nothing asked for twice; no frame drawn when nothing changes; the pixel ratio is held to 2 when 3 would miss frames; it goes on with what it holds when the network goes.
- **The keyboard that comes up** never covers the field being typed in, and the map does not jump when it does.
- Tests run at the phone's size first, with touch, with the processor slowed 4 times and a slow network. The desktop is the second run.

## 14. Nothing without its name

A map of nameless boxes says nothing. **No box is drawn unless its name can be read**, at any zoom, in any space, on any screen, and a test holds it for every frame of a flight.

- What is too small for its name goes with its neighbours into one larger box that has one: "12 more: aco – ins". It is a thing like any other: choosing it goes in, and there they have names.
- What cannot even be gathered is not drawn. The heading over it counts it: "3 too small to show".
- One thing is let off: a **mark**, whose place says what it is, as a note on a staff or a point on a graph (`more` has the bit 4). A Source says so of what it draws to scale, and of nothing else. It is drawn where it is, has its name as soon as that fits, and is never gathered.
- A folder opens only when more than half of what is in it would be named or gathered. Until then it is one box with its own name. That is what the zoom is for.
- The layout helps: sizes are brought nearer to each other (`fair`: the power 0.6, none under a quarter of an even share). The true size is in the note.
- A name stays in the part of its box that is in sight. It is reckoned from sizes alone, so a pan never changes what is gathered.

## 15. The same kind of thing looks the same

What comes again and again in a space (docs or tests in every module) is said once, by color, sign and place, and not by reading its name each time.

- **Color is the kind**, and there are at most six. What a thing belongs to is said by where it is and by the heading over it. A layer (age, churn) takes the color's place while it is on; the sign stays.
- **The same place**: every module has one plan. What it is made of is large and on top, with secondary kinds (data, tests, docs) in a row along the bottom in fixed positions.
- **Kinds stay shut from far out.** A kind opens only when it is large (an extent of 416, or most of the window), so the first picture is the modules and their few kinds, and no more.
- **The key is the filter.** The kinds are listed in the bar with their colors and signs. Pressing one lights it everywhere and says how many; again, and all is as it was (`see.like`).
- **Turned about** (`see.turn`): the same parts grouped by kind and then by module. Each part flies from its old place to its new one, so the eye keeps hold of it.
- A Source gives `like` and `likes` in its chunks, and `turned({ turn, tall })` if it can. It is the first level alone that is laid again: a part's chunk is in fractions of the part, so it goes into any box.

## 16. Headings stay small

A heading says where you are. It is not the thing itself, so it never takes the room of what is in it.

- **It stops growing.** A heading's band is 18 to 31.5 pixels at normal type, less the deeper it is. The room goes to what is inside.
- **It is held at the top** while any of its thing is in sight, with the thing's border round it.
- **A folder that holds one folder shares its heading**: `ui / lib / atlas`. Text, pictures, a note or a second thing in it end the chain. The tree underneath is not changed.
- **Whole or not at all.** A heading that would be cut in half is not drawn.

## 17. The address is the place

Where the eye is, what is open, the filter and the turn are in the address, so any place can be kept as a bookmark or sent to someone. It is written when the map comes to rest, never while it moves.

## 18. Opened, a file is what it says

- **Set to be read**: Markdown is a page, a sheet a table, JSON and objects in code a tree or a table, a package file its scripts and dependencies ([ZUI-KINDS.md](ZUI-KINDS.md)). **Source** has the text as it is written.
- **In its own order.** What is cut into parts keeps the order it has in the file, and names with numbers are in the order of the numbers.
- **Lines wrap** on a phone, with a sign where they do. Nothing is read by moving sideways.
- **Its neighbours** are in a strip above it, with names and pictures. A press opens one.
- **Columns** are another way to the same things, after Smalltalk's browser: a level in each, and what is chosen shown below.

## 19. Notes that go to a model and come back

Notes can be copied out for a model, with the thing each hangs on. What the model writes is pasted back under **Paste answers**, one line of JSON to an answer.
It is checked as one: all of it is kept, or none, and a wrong line is named.

## 20. Talking

People on one map can speak to each other and show a screen. Sound goes from page to page, encrypted by the browser, and never through the server. The microphone is asked for by a press and never before.
At most six tabs at once. Two homes that cannot reach each other need a relay, named in `ATLAS_ICE` ([ZUI-LIVE.md](ZUI-LIVE.md)).
